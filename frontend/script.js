const API_URL = "http://127.0.0.1:5000/api";

let transactions = [];
let editingId = null;
let incomeExpenseChart;
let categoryChart;

let token = localStorage.getItem("token");

// ==================== DARK MODE ====================

const themeToggle = document.getElementById("themeToggle");

function applyTheme(theme) {
    document.body.classList.toggle("dark-mode", theme === "dark");

    themeToggle.textContent =
        theme === "dark" ? "☀️ Light Mode" : "🌙 Dark Mode";
}

const savedTheme = localStorage.getItem("theme") || "light";
applyTheme(savedTheme);

themeToggle.addEventListener("click", () => {
    const theme = document.body.classList.contains("dark-mode")
        ? "light"
        : "dark";

    applyTheme(theme);
    localStorage.setItem("theme", theme);

    if (token) {
        updateCharts();
    }
});

// ==================== AUTHENTICATION ====================

const authSection = document.getElementById("authSection");
const dashboardSection = document.getElementById("dashboardSection");
const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const authMessage = document.getElementById("authMessage");
const logoutButton = document.getElementById("logoutBtn");

// ==================== TRANSACTION ELEMENTS ====================

const expenseForm = document.getElementById("expenseForm");
const transactionList = document.getElementById("transactionList");
const searchInput = document.getElementById("searchInput");
const filterType = document.getElementById("filterType");
const filterCategory = document.getElementById("filterCategory");
const sortTransactions = document.getElementById("sortBy");

// ==================== MONTHLY REPORT ====================

const reportMonth = document.getElementById("reportMonth");
const reportBtn = document.getElementById("reportBtn");
const reportResult = document.getElementById("reportResult");

// ==================== BUDGET ELEMENTS ====================

const budgetForm = document.getElementById("budgetForm");
const budgetMonth = document.getElementById("budgetMonth");
const budgetAmount = document.getElementById("budgetAmount");
const budgetStatus = document.getElementById("budgetStatus");
const budgetProgressBar = document.getElementById("budgetProgressBar");
const budgetPercent = document.getElementById("budgetPercent");

// ==================== FINANCIAL GOALS ====================

const goalForm = document.getElementById("goalForm");
const goalName = document.getElementById("goalName");
const goalTarget = document.getElementById("goalTarget");
const goalSaved = document.getElementById("goalSaved");
const goalStatus = document.getElementById("goalStatus");
const goalProgressBar = document.getElementById("goalProgressBar");
const goalPercent = document.getElementById("goalPercent");

// ==================== CURRENT MONTH ====================

const today = new Date();

const currentMonth =
    today.getFullYear() + "-" +
    String(today.getMonth() + 1).padStart(2, "0");

reportMonth.value = currentMonth;
budgetMonth.value = currentMonth;

// ==================== API HEADERS ====================

function getHeaders() {
    return {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`
    };
}

// ==================== SHOW DASHBOARD ====================

function showDashboard() {
    authSection.style.display = "none";
    dashboardSection.style.display = "block";

    const email = localStorage.getItem("userEmail") || "";

    document.getElementById("userInfo").textContent =
        `Welcome, ${email}`;

    loadTransactions();
    loadGoal();
}

// ==================== SHOW LOGIN ====================

function showLogin() {
    authSection.style.display = "block";
    dashboardSection.style.display = "none";
}

// ==================== REGISTER ====================

registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const name = document.getElementById("registerName").value;
    const email = document.getElementById("registerEmail").value;
    const password = document.getElementById("registerPassword").value;

    try {
        const response = await fetch(`${API_URL}/register`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ name, email, password })
        });

        const data = await response.json();

        if (response.ok) {
            registerForm.reset();

            authMessage.textContent =
                "Registration successful! Please login.";

            authMessage.style.color = "green";
        } else {
            authMessage.textContent =
                data.message || "Registration failed.";

            authMessage.style.color = "red";
        }

    } catch (error) {
        authMessage.textContent = "Unable to connect to server.";
        authMessage.style.color = "red";
    }
});

// ==================== LOGIN ====================

loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const email = document.getElementById("loginEmail").value;
    const password = document.getElementById("loginPassword").value;

    try {
        const response = await fetch(`${API_URL}/login`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (response.ok && data.token) {
            token = data.token;

            localStorage.setItem("token", token);
            localStorage.setItem("userEmail", email);

            authMessage.textContent = "";
            loginForm.reset();

            showDashboard();

        } else {
            authMessage.textContent =
                data.message || "Invalid login details.";

            authMessage.style.color = "red";
        }

    } catch (error) {
        authMessage.textContent = "Unable to connect to server.";
        authMessage.style.color = "red";
    }
});

// ==================== LOGOUT ====================

logoutButton.addEventListener("click", () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userEmail");

    token = null;
    transactions = [];
    editingId = null;

    expenseForm.reset();
    goalForm.reset();

    expenseForm.querySelector(
        'button[type="submit"]'
    ).textContent = "Add Transaction";

    showLogin();
});

// ==================== LOAD TRANSACTIONS ====================

async function loadTransactions() {
    try {
        const response = await fetch(`${API_URL}/transactions`, {
            headers: getHeaders()
        });

        if (response.status === 401) {
            logoutButton.click();
            return;
        }

        if (!response.ok) {
            throw new Error("Failed to load transactions");
        }

        const data = await response.json();

        transactions = Array.isArray(data)
            ? data
            : data.transactions || [];

        updateDashboard();

    } catch (error) {
        console.error("Error loading transactions:", error);
    }
}

// ==================== ADD / UPDATE TRANSACTION ====================

expenseForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const title = document.getElementById("title").value;
    const amount = Number(document.getElementById("amount").value);
    const type = document.getElementById("type").value;
    const category = document.getElementById("category").value;

    const transaction = {
        title,
        amount,
        type,
        category
    };

    const url = editingId !== null
        ? `${API_URL}/transactions/${editingId}`
        : `${API_URL}/transactions`;

    const method = editingId !== null ? "PUT" : "POST";

    try {
        const response = await fetch(url, {
            method: method,
            headers: getHeaders(),
            body: JSON.stringify(transaction)
        });

        if (response.ok) {
            expenseForm.reset();
            editingId = null;

            expenseForm.querySelector(
                'button[type="submit"]'
            ).textContent = "Add Transaction";

            loadTransactions();

        } else {
            alert("Unable to save transaction.");
        }

    } catch (error) {
        console.error(error);
        alert("Unable to connect to server.");
    }
});

// ==================== UPDATE DASHBOARD ====================

function updateDashboard() {
    let income = 0;
    let expense = 0;

    transactions.forEach((transaction) => {
        const amount = Number(transaction.amount);

        if (transaction.type === "income") {
            income += amount;
        } else if (transaction.type === "expense") {
            expense += amount;
        }
    });

    document.getElementById("totalIncome").textContent =
        `₹${income.toFixed(2)}`;

    document.getElementById("totalExpense").textContent =
        `₹${expense.toFixed(2)}`;

    document.getElementById("balance").textContent =
        `₹${(income - expense).toFixed(2)}`;

    displayTransactions();
    updateCharts();
    updateMonthlyReport();
    updateBudget();
}

// ==================== DISPLAY TRANSACTIONS ====================

function displayTransactions() {
    transactionList.innerHTML = "";

    const search = searchInput.value.toLowerCase();
    const selectedType = filterType.value;
    const selectedCategory = filterCategory.value;
    const sort = sortTransactions.value;

    let filtered = transactions.filter((transaction) => {
        const matchesSearch = String(transaction.title)
            .toLowerCase().includes(search);

        const matchesType =
            selectedType === "all" ||
            transaction.type === selectedType;

        const matchesCategory =
            selectedCategory === "all" ||
            transaction.category === selectedCategory;

        return matchesSearch && matchesType && matchesCategory;
    });

    filtered.sort((a, b) => {
        if (sort === "high") {
            return Number(b.amount) - Number(a.amount);
        }

        if (sort === "low") {
            return Number(a.amount) - Number(b.amount);
        }

        const dateA = new Date(a.created_at);
        const dateB = new Date(b.created_at);

        return sort === "oldest"
            ? dateA - dateB
            : dateB - dateA;
    });

    filtered.forEach((transaction) => {
        const li = document.createElement("li");
        const details = document.createElement("span");

        details.textContent =
            `${transaction.title} | ₹${Number(transaction.amount).toFixed(2)} | ` +
            `${transaction.type} | ${transaction.category}`;

        const actions = document.createElement("div");

        const editButton = document.createElement("button");
        editButton.textContent = "Edit";
        editButton.className = "edit-btn";
        editButton.onclick = () => editTransaction(transaction.id);

        const deleteButton = document.createElement("button");
        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-btn";
        deleteButton.onclick = () => deleteTransaction(transaction.id);

        actions.append(editButton, deleteButton);
        li.append(details, actions);
        transactionList.appendChild(li);
    });

    if (filtered.length === 0) {
        const li = document.createElement("li");
        li.textContent = "No transactions found.";
        transactionList.appendChild(li);
    }
}

// ==================== EDIT TRANSACTION ====================

function editTransaction(id) {
    const transaction = transactions.find(
        (item) => String(item.id) === String(id)
    );

    if (!transaction) return;

    document.getElementById("title").value = transaction.title;
    document.getElementById("amount").value = transaction.amount;
    document.getElementById("type").value = transaction.type;
    document.getElementById("category").value = transaction.category;

    editingId = id;

    expenseForm.querySelector(
        'button[type="submit"]'
    ).textContent = "Update Transaction";

    expenseForm.scrollIntoView({ behavior: "smooth" });
}

// ==================== DELETE TRANSACTION ====================

async function deleteTransaction(id) {
    if (!confirm("Are you sure you want to delete this transaction?")) {
        return;
    }

    try {
        const response = await fetch(`${API_URL}/transactions/${id}`, {
            method: "DELETE",
            headers: getHeaders()
        });

        if (response.ok) {
            if (String(editingId) === String(id)) {
                editingId = null;
                expenseForm.reset();

                expenseForm.querySelector(
                    'button[type="submit"]'
                ).textContent = "Add Transaction";
            }

            loadTransactions();
        } else {
            alert("Unable to delete transaction.");
        }

    } catch (error) {
        console.error(error);
    }
}

// ==================== SEARCH, FILTER AND SORT ====================

searchInput.addEventListener("input", displayTransactions);
filterType.addEventListener("change", displayTransactions);
filterCategory.addEventListener("change", displayTransactions);
sortTransactions.addEventListener("change", displayTransactions);

// ==================== MONTHLY REPORT ====================

function updateMonthlyReport() {
    const month = reportMonth.value;

    let income = 0;
    let expense = 0;

    transactions.forEach((transaction) => {
        const date = String(transaction.created_at).slice(0, 7);

        if (date === month) {
            if (transaction.type === "income") {
                income += Number(transaction.amount);
            } else if (transaction.type === "expense") {
                expense += Number(transaction.amount);
            }
        }
    });

    reportResult.textContent =
        `Income: ₹${income.toFixed(2)} | ` +
        `Expense: ₹${expense.toFixed(2)} | ` +
        `Savings: ₹${(income - expense).toFixed(2)}`;
}

reportBtn.addEventListener("click", updateMonthlyReport);
reportMonth.addEventListener("change", updateMonthlyReport);

// ==================== MONTHLY BUDGET ====================

function getBudgetKey() {
    const email = localStorage.getItem("userEmail") || "default";
    return `budget_${email}_${budgetMonth.value}`;
}

budgetForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const amount = Number(budgetAmount.value);

    if (amount <= 0) {
        alert("Enter a valid budget.");
        return;
    }

    localStorage.setItem(getBudgetKey(), amount);
    updateBudget();
});

function updateBudget() {
    const month = budgetMonth.value;
    const budget = Number(localStorage.getItem(getBudgetKey())) || 0;

    let spent = 0;

    transactions.forEach((transaction) => {
        const date = String(transaction.created_at).slice(0, 7);

        if (transaction.type === "expense" && date === month) {
            spent += Number(transaction.amount);
        }
    });

    if (budget === 0) {
        budgetStatus.textContent =
            "Set a monthly budget to track spending.";

        budgetProgressBar.style.width = "0%";
        budgetPercent.textContent = "";
        budgetAmount.value = "";

        return;
    }

    budgetAmount.value = budget;

    const remaining = budget - spent;
    const percentage = (spent / budget) * 100;

    budgetStatus.textContent =
        `Budget: ₹${budget.toFixed(2)} | ` +
        `Spent: ₹${spent.toFixed(2)} | ` +
        `Remaining: ₹${remaining.toFixed(2)}`;

    budgetProgressBar.style.width =
        `${Math.min(percentage, 100)}%`;

    budgetPercent.textContent =
        `${percentage.toFixed(1)}% of budget used`;

    if (percentage >= 100) {
        budgetProgressBar.style.background = "#dc2626";
    } else if (percentage >= 75) {
        budgetProgressBar.style.background = "#f59e0b";
    } else {
        budgetProgressBar.style.background = "#22c55e";
    }
}

budgetMonth.addEventListener("change", updateBudget);

// ==================== FINANCIAL GOALS ====================

function getGoalKey() {
    const email = localStorage.getItem("userEmail") || "default";
    return `financial_goal_${email}`;
}

// Save Financial Goal

goalForm.addEventListener("submit", (e) => {
    e.preventDefault();

    const name = goalName.value.trim();
    const target = Number(goalTarget.value);
    const saved = Number(goalSaved.value);

    if (!name || target <= 0 || saved < 0) {
        alert("Please enter valid goal details.");
        return;
    }

    const goal = {
        name,
        target,
        saved
    };

    localStorage.setItem(getGoalKey(), JSON.stringify(goal));

    updateGoalProgress(goal);
});

// Load Saved Goal

function loadGoal() {
    const storedGoal = localStorage.getItem(getGoalKey());

    if (!storedGoal) {
        goalForm.reset();

        goalStatus.textContent =
            "Set a financial goal to track your savings.";

        goalProgressBar.style.width = "0%";
        goalPercent.textContent = "";

        return;
    }

    try {
        const goal = JSON.parse(storedGoal);

        goalName.value = goal.name;
        goalTarget.value = goal.target;
        goalSaved.value = goal.saved;

        updateGoalProgress(goal);

    } catch (error) {
        console.error("Error loading goal:", error);
    }
}

// Financial Goal Progress

function updateGoalProgress(goal) {
    const percentage = (goal.saved / goal.target) * 100;
    const remaining = Math.max(goal.target - goal.saved, 0);

    goalStatus.textContent =
        `Goal: ${goal.name} | ` +
        `Target: ₹${goal.target.toFixed(2)} | ` +
        `Saved: ₹${goal.saved.toFixed(2)} | ` +
        `Remaining: ₹${remaining.toFixed(2)}`;

    goalProgressBar.style.width =
        `${Math.min(percentage, 100)}%`;

    if (percentage >= 100) {
        goalProgressBar.style.background = "#16a34a";

        goalPercent.textContent =
            "🎉 Congratulations! Goal Achieved!";

        goalPercent.style.color = "#16a34a";

    } else {
        goalProgressBar.style.background = "#8b5cf6";

        goalPercent.textContent =
            `${percentage.toFixed(1)}% of goal completed`;

        goalPercent.style.color = "#8b5cf6";
    }
}

// ==================== CHARTS ====================

function updateCharts() {
    let income = 0;
    let expense = 0;
    const categories = {};

    transactions.forEach((transaction) => {
        const amount = Number(transaction.amount);

        if (transaction.type === "income") {
            income += amount;

        } else if (transaction.type === "expense") {
            expense += amount;

            const category = transaction.category;

            categories[category] =
                (categories[category] || 0) + amount;
        }
    });

    if (incomeExpenseChart) {
        incomeExpenseChart.destroy();
    }

    if (categoryChart) {
        categoryChart.destroy();
    }

    const chartTextColor =
        document.body.classList.contains("dark-mode")
            ? "#e2e8f0"
            : "#333333";

    incomeExpenseChart = new Chart(
        document.getElementById("incomeExpenseChart"),
        {
            type: "bar",
            data: {
                labels: ["Income", "Expense"],
                datasets: [{
                    label: "Amount (₹)",
                    data: [income, expense],
                    backgroundColor: ["#16a34a", "#dc2626"]
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        labels: {
                            color: chartTextColor
                        }
                    }
                },
                scales: {
                    x: {
                        ticks: {
                            color: chartTextColor
                        }
                    },
                    y: {
                        beginAtZero: true,
                        ticks: {
                            color: chartTextColor
                        }
                    }
                }
            }
        }
    );

    categoryChart = new Chart(
        document.getElementById("categoryChart"),
        {
            type: "pie",
            data: {
                labels: Object.keys(categories),
                datasets: [{
                    data: Object.values(categories),
                    backgroundColor: [
                        "#2563eb",
                        "#16a34a",
                        "#dc2626",
                        "#f59e0b",
                        "#8b5cf6",
                        "#06b6d4",
                        "#ec4899"
                    ]
                }]
            },
            options: {
                responsive: true,
                plugins: {
                    legend: {
                        labels: {
                            color: chartTextColor
                        }
                    }
                }
            }
        }
    );
}

// ==================== EXPORT CSV ====================

document.getElementById("exportBtn").addEventListener("click", () => {
    if (transactions.length === 0) {
        alert("No transactions to export.");
        return;
    }

    const escapeCSV = (value) =>
        `"${String(value ?? "").replace(/"/g, '""')}"`;

    let csv = "Title,Amount,Type,Category,Date\n";

    transactions.forEach((transaction) => {
        csv += [
            transaction.title,
            transaction.amount,
            transaction.type,
            transaction.category,
            transaction.created_at
        ].map(escapeCSV).join(",") + "\n";
    });

    const blob = new Blob([csv], {
        type: "text/csv;charset=utf-8;"
    });

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = "expense_report.csv";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
});

// ==================== INITIAL LOAD ====================

if (token) {
    showDashboard();
} else {
    showLogin();
}

console.log("Smart Expense Tracker JavaScript loaded!");