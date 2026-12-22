
from flask import Flask, request, jsonify
from flask_cors import CORS
from flask_bcrypt import Bcrypt
from functools import wraps
from datetime import datetime, timedelta, timezone
import mysql.connector
import jwt
import os

app = Flask(__name__)
CORS(app)

bcrypt = Bcrypt(app)

# Security configuration
app.config["JWT_SECRET_KEY"] = os.environ.get("JWT_SECRET_KEY")

# MySQL connection
def get_db_connection():
    return mysql.connector.connect(
        host="localhost",
        user="root",
        password=os.environ.get("DB_PASSWORD"),
        database="expense_tracker"
    )


# JWT authentication decorator
def token_required(func):
    @wraps(func)
    def decorated(*args, **kwargs):

        auth_header = request.headers.get("Authorization")

        if not auth_header or not auth_header.startswith("Bearer "):
            return jsonify({"error": "Token is missing"}), 401

        token = auth_header.split(" ", 1)[1]

        try:
            data = jwt.decode(
                token,
                app.config["JWT_SECRET_KEY"],
                algorithms=["HS256"]
            )

            request.user_id = data["user_id"]

        except jwt.ExpiredSignatureError:
            return jsonify({"error": "Token expired"}), 401

        except jwt.InvalidTokenError:
            return jsonify({"error": "Invalid token"}), 401

        return func(*args, **kwargs)

    return decorated


# USER REGISTRATION
@app.route("/api/register", methods=["POST"])
def register():

    data = request.get_json(silent=True) or {}

    name = str(data.get("name", "")).strip()
    email = str(data.get("email", "")).strip().lower()
    password = data.get("password", "")

    if not name or not email or not password:
        return jsonify({"error": "All fields are required"}), 400

    if len(password) < 8:
        return jsonify({
            "error": "Password must contain at least 8 characters"
        }), 400

    password_hash = bcrypt.generate_password_hash(
        password
    ).decode("utf-8")

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute(
            """
            INSERT INTO users (name, email, password_hash)
            VALUES (%s, %s, %s)
            """,
            (name, email, password_hash)
        )

        conn.commit()

        return jsonify({
            "message": "Registration successful"
        }), 201

    except mysql.connector.IntegrityError:
        return jsonify({"error": "Email already registered"}), 409

    finally:
        cursor.close()
        conn.close()


# USER LOGIN
@app.route("/api/login", methods=["POST"])
def login():

    data = request.get_json(silent=True) or {}

    email = str(data.get("email", "")).strip().lower()
    password = data.get("password", "")

    if not email or not password:
        return jsonify({
            "error": "Email and password are required"
        }), 400

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute(
            """
            SELECT id, name, password_hash
            FROM users
            WHERE email = %s
            """,
            (email,)
        )

        user = cursor.fetchone()

    finally:
        cursor.close()
        conn.close()

    if not user or not bcrypt.check_password_hash(
        user[2], password
    ):
        return jsonify({"error": "Invalid email or password"}), 401

    token = jwt.encode(
        {
            "user_id": user[0],
            "exp": datetime.now(timezone.utc) + timedelta(hours=2)
        },
        app.config["JWT_SECRET_KEY"],
        algorithm="HS256"
    )

    return jsonify({
        "message": "Login successful",
        "token": token,
        "user": {
            "id": user[0],
            "name": user[1],
            "email": email
        }
    }), 200


# Format transaction data
def format_transaction(row):
    return {
        "id": row[0],
        "title": row[1],
        "amount": float(row[2]),
        "type": row[3],
        "category": row[4],
        "created_at": str(row[5])
    }


# GET USER TRANSACTIONS
@app.route("/api/transactions", methods=["GET"])
@token_required
def get_transactions():

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute(
            """
            SELECT id, title, amount, type, category, created_at
            FROM transactions
            WHERE user_id = %s
            ORDER BY id DESC
            """,
            (request.user_id,)
        )

        rows = cursor.fetchall()

        return jsonify([
            format_transaction(row) for row in rows
        ])

    finally:
        cursor.close()
        conn.close()


# ADD TRANSACTION
@app.route("/api/transactions", methods=["POST"])
@token_required
def add_transaction():

    data = request.get_json(silent=True) or {}

    title = str(data.get("title", "")).strip()
    amount = data.get("amount")
    transaction_type = data.get("type")
    category = str(data.get("category", "")).strip()

    try:
        amount = float(amount)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid amount"}), 400

    if (
        not title or
        amount <= 0 or
        transaction_type not in ["income", "expense"] or
        not category
    ):
        return jsonify({"error": "Invalid transaction details"}), 400

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute(
            """
            INSERT INTO transactions
            (title, amount, type, category, user_id)
            VALUES (%s, %s, %s, %s, %s)
            """,
            (
                title,
                amount,
                transaction_type,
                category,
                request.user_id
            )
        )

        conn.commit()
        new_id = cursor.lastrowid

        return jsonify({
            "message": "Transaction added",
            "id": new_id
        }), 201

    finally:
        cursor.close()
        conn.close()


# UPDATE TRANSACTION
@app.route("/api/transactions/<int:id>", methods=["PUT"])
@token_required
def update_transaction(id):

    data = request.get_json(silent=True) or {}

    title = str(data.get("title", "")).strip()
    amount = data.get("amount")
    transaction_type = data.get("type")
    category = str(data.get("category", "")).strip()

    try:
        amount = float(amount)
    except (TypeError, ValueError):
        return jsonify({"error": "Invalid amount"}), 400

    if (
        not title or
        amount <= 0 or
        transaction_type not in ["income", "expense"] or
        not category
    ):
        return jsonify({"error": "Invalid transaction details"}), 400

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute(
            """
            UPDATE transactions
            SET title=%s, amount=%s, type=%s, category=%s
            WHERE id=%s AND user_id=%s
            """,
            (
                title,
                amount,
                transaction_type,
                category,
                id,
                request.user_id
            )
        )

        conn.commit()

        if cursor.rowcount == 0:
            return jsonify({"error": "Transaction not found"}), 404

        return jsonify({"message": "Transaction updated"})

    finally:
        cursor.close()
        conn.close()


# DELETE TRANSACTION
@app.route("/api/transactions/<int:id>", methods=["DELETE"])
@token_required
def delete_transaction(id):

    conn = get_db_connection()
    cursor = conn.cursor()

    try:
        cursor.execute(
            """
            DELETE FROM transactions
            WHERE id=%s AND user_id=%s
            """,
            (id, request.user_id)
        )

        conn.commit()

        if cursor.rowcount == 0:
            return jsonify({"error": "Transaction not found"}), 404

        return jsonify({"message": "Transaction deleted"})

    finally:
        cursor.close()
        conn.close()


if __name__ == "__main__":

    if not app.config["JWT_SECRET_KEY"]:
        raise RuntimeError("Set the JWT_SECRET_KEY environment variable")

    if not os.environ.get("DB_PASSWORD"):
        raise RuntimeError("Set the DB_PASSWORD environment variable")

    app.run(debug=True)

