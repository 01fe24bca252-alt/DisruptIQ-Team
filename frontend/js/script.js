console.log("DisruptIQ script.js loaded successfully!");
const API = "http://localhost:5000/api";

// Automatically attach login token to API requests
const originalFetch = window.fetch.bind(window);

window.fetch = function (url, options = {}) {
    const token = localStorage.getItem("disruptiqToken");

    if (
        typeof url === "string" &&
        url.startsWith(API) &&
        !url.includes("/auth/login") &&
        token
    ) {
        const headers = new Headers(options.headers || {});
        headers.set("Authorization", `Bearer ${token}`);

        options = {
            ...options,
            headers
        };
    }

    return originalFetch(url, options);
};

// Switch between pages
function showPage(pageId, link) {
    document.querySelectorAll(".page").forEach(page => {
        page.classList.add("hidden");
    });

    const selectedPage = document.getElementById(pageId);
    
    if (selectedPage) {
        selectedPage.classList.remove("hidden");
    }

    // Refresh dropdown data whenever the related page is opened.
    // This ensures the API request runs after login and the token is available.
    if (pageId === "materials") {
    loadSupplierOptions();
    loadMaterials();
    loadStockReceiptOptions();
    loadStockReceipts();
    loadProductionConsumption();
}

    

    if (pageId === "production") {
    loadProductionMaterials();
    loadProductionRemainingStock();
    loadProductionConsumption();
}

    // Load department accounts when Admin opens User Management.
    if (pageId === "users") {
        loadDepartmentUsers();
    }
// Load supply requests for Admin and Supplier Department
if (pageId === "dashboard" || pageId === "suppliers") {

    const user = JSON.parse(
        localStorage.getItem("disruptiqUser") || "{}"
    );
    console.log("Current logged-in user:", user);
console.log("Current page:", pageId);

    if (
        user.role === "Admin" ||
        (user.role === "Department User" &&
         user.department === "Supplier")
    ) {
        loadSupplyRequests();
    }

    if (user.role === "Admin" && pageId === "dashboard") {
        loadSupplyRequestOptions();
    }
}

    document.querySelectorAll("nav a").forEach(item => {
        item.classList.remove("active");
    });

    if (link) {
        link.classList.add("active");
    }

    const pageTitle = document.getElementById("pageTitle");
    console.log("Currently opened page:", pageId);
    if (pageTitle) {
        const pageTitles = {
    dashboard: "Dashboard",
    suppliers: "Suppliers",
    materials: "Inventory",
    production: "Production",
    users: "User Management"
};

pageTitle.textContent = pageTitles[pageId] || pageId;
    }
}

// Add supplier through backend API
const supplierForm = document.getElementById("supplierForm");

if (supplierForm) {
    supplierForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const supplierData = {
            supplierName: document.getElementById("supplierName").value,
            email: document.getElementById("supplierEmail").value,
            phone: document.getElementById("supplierPhone").value,
            material: document.getElementById("supplierMaterial").value,
            address: document.getElementById("supplierAddress").value
        };

        try {
            const response = await fetch(`${API}/suppliers`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${localStorage.getItem("disruptiqToken")}`
                },
                body: JSON.stringify(supplierData)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Unable to add supplier");
            }

            alert("Supplier added successfully!");
            this.reset();
            loadSuppliers();
            loadSupplierOptions();
            loadDashboard();
            loadDisruptionMaterials();

        } catch (error) {
            alert("Error: " + error.message);
        }
    });
}


// Display suppliers
async function loadSuppliers() {
    try {
        const response = await fetch(`${API}/suppliers`);

        if (!response.ok) {
            throw new Error("Unable to load suppliers");
        }

        const suppliers = await response.json();
        console.log("Suppliers received:", suppliers);

        let html = "";

        if (suppliers.length === 0) {
            html = "<p>No suppliers added yet.</p>";
        } else {
            html = `
                <table>
                    <tr>
                        <th>Name</th>
                        <th>Material</th>
                        <th>Email</th>
                        <th>Phone</th>
                    </tr>
                    ${suppliers.map(supplier => `
                        <tr>
                            <td>${supplier.supplierName}</td>
                            <td>${supplier.material || "-"}</td>
                            <td>${supplier.email}</td>
                            <td>${supplier.phone}</td>
                        </tr>
                    `).join("")}
                </table>
            `;
        }

        document.getElementById("supplierList").innerHTML = html;

    } catch (error) {
        document.getElementById("supplierList").textContent = error.message;
    }
}

async function loadDashboard() {
    try {
        const endpoints = ["suppliers", "materials", "disruptions"];

        const results = await Promise.all(
            endpoints.map(async endpoint => {
                const response = await fetch(`${API}/${endpoint}`);

                if (!response.ok) {
                    throw new Error(`Failed to load ${endpoint}`);
                }

                return response.json();
            })
    );

        const suppliers = results[0];
        const materials = results[1];
        const disruptions = results[2];

        // Collect stock locations from Materials
        const stockLocations = [];

        materials.forEach(material => {
            if (material.stockLocations?.length) {
                material.stockLocations.forEach(location => {
                    stockLocations.push({
                        materialName: material.materialName,
                        warehouse: location.warehouse,
                        availableStock: location.availableStock,
                        minimumStockLevel: location.minimumStockLevel
                    });
                });
            } else if (material.warehouse) {
                stockLocations.push({
                    materialName: material.materialName,
                    warehouse: material.warehouse,
                    availableStock: material.availableStock,
                    minimumStockLevel: material.minimumStockLevel
                });
            }
        });

                // Summary Cards
        const supplierCountEl = document.getElementById("supplierCount");
        if (supplierCountEl) supplierCountEl.textContent = suppliers.length;

        const materialCountEl = document.getElementById("materialCount");
        if (materialCountEl) materialCountEl.textContent = materials.length;

        const stockLocationCountEl = document.getElementById("stockLocationCount");
        if (stockLocationCountEl) stockLocationCountEl.textContent = stockLocations.length;

        const disruptionCountEl = document.getElementById("disruptionCount");
        if (disruptionCountEl) disruptionCountEl.textContent = disruptions.length;

        // Disruption Priority Overview
        const priorities = ["Critical", "High", "Medium", "Low"];
        const priorityCounts = {};

        priorities.forEach(priority => {
            priorityCounts[priority] = disruptions.filter(item => {
                const level = item.analysis?.priority || item.priority;
                return level?.toLowerCase() === priority.toLowerCase();
            }).length;
        });

        const dashboardPriorityEl = document.getElementById("dashboardPriority");

        if (dashboardPriorityEl) {
            dashboardPriorityEl.innerHTML = priorities.map(priority =>
                `<p><strong>${priority}:</strong> ${priorityCounts[priority]}</p>`
            ).join("");
        }

        // Recent Disruptions
        const recent = [...disruptions]
            .sort((a, b) =>
                new Date(b.createdAt || 0) - new Date(a.createdAt || 0)
            )
            .slice(0, 5);

        const recentDisruptionsEl = document.getElementById("recentDisruptions");

        if (recentDisruptionsEl) {
            recentDisruptionsEl.innerHTML = recent.length
                ? recent.map(item => `
                    <p>
                        <strong>${escapeHTML(item.disruptionType || "Disruption")}</strong><br>
                        ${escapeHTML(item.description || "No description")}<br>
                        Priority: ${escapeHTML(item.analysis?.priority || item.priority || "Not available")}
                    </p>
                `).join("")
                : "<p>No disruptions reported yet.</p>";
        }
// Dashboard Team Assignment
const dashboardAssignments = document.getElementById(
    "dashboardDisruptionAssignments"
);

if (dashboardAssignments) {
    const teamsResponse = await fetch(`${API}/teams`);

    if (!teamsResponse.ok) {
        throw new Error("Unable to load Admin teams");
    }

    const teams = await teamsResponse.json();

    dashboardAssignments.innerHTML = disruptions.length
        ? disruptions.map(item => {
            const assignedId =
                item.assignedTeam?._id || item.assignedTeam || "";

            return `
                <div class="panel">
                    <p><strong>${escapeHTML(item.disruptionType || "Disruption")}</strong></p>
                    <p>${escapeHTML(item.description || "No description")}</p>
                    <p>Priority: ${escapeHTML(item.priority || "N/A")}</p>
                    <p>Status: ${escapeHTML(item.status || "N/A")}</p>

                    <label>Assign Team:</label>
                    <select onchange="assignDisruptionTeam('${item._id}', this.value)">
                        <option value="">Select Team</option>
                        ${teams.map(team => `
                            <option value="${team._id}"
                                ${String(assignedId) === String(team._id) ? "selected" : ""}>
                                ${escapeHTML(team.teamName)}
                            </option>
                        `).join("")}
                    </select>
                </div>
            `;
        }).join("")
        : "<p>No disruptions available for assignment.</p>";
}


        // Low Stock Alerts
        const lowStockItems = stockLocations.filter(item =>
            Number(item.availableStock) <= Number(item.minimumStockLevel)
        );

        const stockAlertsEl = document.getElementById("stockAlerts");

        if (stockAlertsEl) {
            stockAlertsEl.innerHTML = lowStockItems.length
                ? lowStockItems.map(item => `
                    <p>
                        <strong>${escapeHTML(item.materialName || "Unknown Material")}</strong><br>
                        Warehouse: ${escapeHTML(item.warehouse || "Not specified")}<br>
                        Available Stock: ${item.availableStock}<br>
                        Minimum Stock Level: ${item.minimumStockLevel}
                    </p>
                `).join("")
                : "<p>No low-stock alerts.</p>";
        }

           await loadStockMISReports();

    } catch (error) {
        console.error("Dashboard loading error:", error);
    }
}

// Load Suppliers into Material Dropdown
async function loadSupplierOptions() {
    const dropdown = document.getElementById("materialSupplier");

    // Stop safely if this page does not contain the supplier dropdown.
    if (!dropdown) return;

    dropdown.innerHTML = '<option value="">Loading suppliers...</option>';

    try {
        const response = await fetch(`${API}/suppliers`);

        if (!response.ok) {
            throw new Error("Unable to load suppliers. Please log in again or check your access.");
        }

        const suppliers = await response.json();

        dropdown.innerHTML = '<option value="">Select Supplier</option>';

        if (!Array.isArray(suppliers) || suppliers.length === 0) {
            dropdown.innerHTML = '<option value="">No suppliers available</option>';
            return;
        }

        suppliers.forEach(supplier => {
            if (!supplier._id || !supplier.supplierName) return;

            const option = document.createElement("option");
            option.value = supplier._id;
            option.textContent = supplier.supplierName;
            dropdown.appendChild(option);
        });

        if (dropdown.options.length === 1) {
            dropdown.innerHTML = '<option value="">No valid suppliers available</option>';
        }

    } catch (error) {
        console.error("Supplier dropdown error:", error);
        dropdown.innerHTML = '<option value="">Unable to load suppliers</option>';
    }
}


async function loadMaterials() {
    try {
        const response = await fetch(`${API}/materials`);

        if (!response.ok) {
            throw new Error("Unable to load materials");
        }

        const materials = await response.json();

        let html = "";

        if (materials.length === 0) {
            html = "<p>No materials added yet.</p>";
        } else {
            html = `
                <table>
                    <tr>
                        <th>Material Name</th>
                        <th>Material Code</th>
                        <th>Category</th>
                        <th>Criticality</th>
                        <th>Supplier</th>
                        <th>Warehouse</th>
                        <th>Available Stock</th>
                        <th>Daily Usage</th>
                        <th>Minimum Stock</th>
                    </tr>

                    ${materials.map(material => {
                        const locations = material.stockLocations || [];

                        const renderRow = (location) => {
                            const stock = Number(location.availableStock || 0);
                            const minimum = Number(location.minimumStockLevel || 0);
                            const maxStock = Math.max(stock, minimum, 1);
                            const percentage = Math.min((stock / maxStock) * 100, 100);
                            const lowStock = stock <= minimum;

                            return `
                                <tr>
                                    <td>${material.materialName}</td>
                                    <td>${material.materialCode}</td>
                                    <td>${material.category}</td>
                                    <td>${material.criticality}</td>
                                    <td>${material.supplier?.supplierName || "N/A"}</td>
                                    <td>${location.warehouse}</td>
                                    <td>
                                        <div class="stock-visual">
                                            <div class="stock-visual-info">
                                                <strong>${stock}</strong>
                                                <span>${lowStock ? "Low Stock" : "Available"}</span>
                                            </div>
                                            <div class="stock-visual-track">
                                                <div class="stock-visual-fill ${lowStock ? "low" : "normal"}"
                                                     style="width: ${percentage}%;">
                                                </div>
                                            </div>
                                        </div>
                                    </td>
                                    <td>${location.averageDailyUsage}</td>
                                    <td>${minimum}</td>
                                </tr>
                            `;
                        };

                        return locations.length > 0
                            ? locations.map(renderRow).join("")
                            : renderRow({
                                warehouse: material.warehouse || "N/A",
                                availableStock: material.availableStock ?? 0,
                                averageDailyUsage: material.averageDailyUsage ?? 0,
                                minimumStockLevel: material.minimumStockLevel ?? 0
                            });
                    }).join("")}
                </table>
            `;
        }

        document.getElementById("materialList").innerHTML = html;

    } catch (error) {
        document.getElementById("materialList").textContent = error.message;
    }
}


// Add Material with Stock Information
const materialForm = document.getElementById("materialForm");

if (materialForm) {
    materialForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const materialData = {
            materialName: document.getElementById("materialName").value.trim(),
            materialCode: document.getElementById("materialCode").value.trim(),
            category: document.getElementById("materialCategory").value.trim(),
            criticality: document.getElementById("materialCriticality").value,
            supplier: document.getElementById("materialSupplier").value,
            warehouse: document.getElementById("materialWarehouse").value.trim(),
            availableStock: Number(document.getElementById("materialAvailableStock").value),
            averageDailyUsage: Number(document.getElementById("materialDailyUsage").value),
            minimumStockLevel: Number(document.getElementById("materialMinimumStock").value)
        };

        try {
            const response = await fetch(`${API}/materials`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(materialData)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Unable to add material");
            }

            alert("Material added successfully!");

            materialForm.reset();

            loadMaterials();
            loadSupplierOptions();
            loadDashboard();

        } catch (error) {
            alert("Error: " + error.message);
            console.error("Material error:", error);
        }
    });
}


// Load Material Data
loadSupplierOptions();
loadMaterials();



async function loadDisruptionMaterials() {
    try {
        const response = await fetch(`${API}/materials`);

        if (!response.ok) {
            throw new Error("Unable to load materials");
        }

        const materials = await response.json();

        const dropdown = document.getElementById("disruptionMaterial");

        if (!dropdown) return;

        dropdown.innerHTML =
            '<option value="">Select Material</option>';

        materials.forEach(material => {
            const option = document.createElement("option");

            option.value = material._id;
            option.textContent = material.materialName;

dropdown.appendChild(option);
        });

    } catch (error) {
        console.error("Disruption material loading error:", error);
    }
}

// Load Disruption Data
loadDisruptionMaterials();
loadDisruptions();
// ================= DISRUPTION MANAGEMENT =================
const disruptionForm = document.getElementById("disruptionForm");

if (disruptionForm) {
    disruptionForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const disruptionData = {
            disruptionType: document.getElementById("disruptionType").value,
            description: document.getElementById("disruptionDescription").value,
            material: document.getElementById("disruptionMaterial").value,
            expectedDelayDays: Number(
                document.getElementById("expectedDelayDays").value
            ),
            reportedBy: document.getElementById("reportedBy").value
        };

        try {
            const response = await fetch(`${API}/disruptions`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(disruptionData)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Unable to report disruption");
            }

            alert(
                "Disruption reported successfully!\n" +
                "Priority: " + result.analysis.priority
            );

            disruptionForm.reset();

            loadDisruptions();
            loadDashboard();

        } catch (error) {
            alert("Error: " + error.message);
            console.error("Disruption error:", error);
        }
    });
}


// Display reported disruptions and Admin team assignment
async function loadDisruptions() {
    const disruptionList = document.getElementById("disruptionList");

    if (!disruptionList) return;

    try {
        const disruptionsResponse = await fetch(`${API}/disruptions`);

        if (!disruptionsResponse.ok) {
            throw new Error("Unable to load disruptions");
        }

        const disruptions = await disruptionsResponse.json();

        const currentUser = JSON.parse(
            localStorage.getItem("disruptiqUser") || "{}"
        );

        const isAdmin =
    String(currentUser.role || "").toLowerCase() === "admin";
    

        let teams = [];

        // Only Admin needs the team list
        if (isAdmin) {
            const teamsResponse = await fetch(`${API}/teams`);

            if (!teamsResponse.ok) {
                throw new Error("Unable to load Admin teams");
            }

            teams = await teamsResponse.json();
            
        }

        if (disruptions.length === 0) {
            disruptionList.innerHTML = "<p>No disruptions reported yet.</p>";
            return;
        }

        disruptionList.innerHTML = `
            <table>
                <tr>
                    <th>Type</th>
                    <th>Description</th>
                    <th>Material</th>
                    <th>Delay</th>
                    <th>Priority</th>
                    <th>Status</th>
                    <th>Explanation</th>
                    ${isAdmin ? "<th>Assign Team</th>" : ""}
                </tr>

                ${disruptions.map(item => {
                    const assignedId =
                        item.assignedTeam?._id || item.assignedTeam || "";

                    return `
                        <tr>
                            <td>${escapeHTML(item.disruptionType || "")}</td>
                            <td>${escapeHTML(item.description || "")}</td>
                            <td>${escapeHTML(item.material?.materialName || "N/A")}</td>
                            <td>${item.expectedDelayDays} days</td>
                            <td>${escapeHTML(item.priority || "N/A")}</td>
                            <td>${escapeHTML(item.status || "N/A")}</td>
                            <td>${escapeHTML(item.explanation || "N/A")}</td>

                            ${isAdmin ? `
                                <td>
                                    <select
                                        onchange="assignDisruptionTeam('${item._id}', this.value)"
                                    >
                                        <option value="">Select Team</option>

                                        ${teams.map(team => `
                                            <option
                                                value="${team._id}"
                                                ${String(assignedId) === String(team._id) ? "selected" : ""}
                                            >
                                                ${escapeHTML(team.teamName)}
                                            </option>
                                        `).join("")}
                                    </select>
                                </td>
                            ` : ""}
                        </tr>
                    `;
                }).join("")}
            </table>
        `;
                if (productionList) {
            productionList.innerHTML = list
                ? list.innerHTML
                : "<p>Consumption records loaded.</p>";
        }

    } catch (error) {
        disruptionList.textContent = error.message;
        console.error("Disruption loading error:", error);
    }
}

async function assignDisruptionTeam(disruptionId, teamId) {
    if (!teamId) return;

    try {
        const response = await fetch(
            `${API}/disruptions/${disruptionId}/assign-team`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    assignedTeam: teamId
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Team assignment failed");
        }

        alert("Team assigned successfully!");

        await loadDashboard();
        await loadDisruptions();

    } catch (error) {
        alert(error.message);
        console.error("Team assignment error:", error);
    }
}

// Load disruptions when website opens
loadDisruptions();

// ================= LOGIN FUNCTIONALITY =================


// Show only the modules allowed for the logged-in user
function updateSidebarAccess(user) {

   

    const departmentPages = {
    Supplier: ["suppliers"],
    Inventory: ["materials"],
    Production: ["production"]
};

const allowedPages = departmentPages[user.department] || [];

document.querySelectorAll("nav a").forEach(link => {

        const onclickCode = link.getAttribute("onclick") || "";
        const match = onclickCode.match(/showPage\(['"]([^'"]+)['"]/);

        if (!match) {
            link.style.display = "";
            return;
        }

        const pageId = match[1];

        if (user.role === "Admin") {
            link.style.display = "";
        } else {
            link.style.display =
                allowedPages.includes(pageId) ? "" : "none";
        }
    });
}
// Control Supplier page sections based on login department
function updateSupplierPageAccess(user) {
    const isAdmin = user.role === "Admin";

    const supplierPage = document.getElementById("suppliers");

    if (!supplierPage) return;

    const welcome = supplierPage.querySelector(".module-welcome");
    const summary = supplierPage.querySelector(".module-summary");

    const addSupplierPanel = supplierPage.querySelector(
        ".module-panel:not(#supplierIncomingRequestsPanel):not(.supplier-records)"
    );

    const supplierRecords = supplierPage.querySelector(".supplier-records");
    const incomingRequests = supplierPage.querySelector(
    "#supplierIncomingRequestsPanel"
);

    if (welcome) welcome.style.display = "";
    if (summary) summary.style.display = "";
    if (addSupplierPanel) addSupplierPanel.style.display = isAdmin ? "" : "none";
    if (supplierRecords) supplierRecords.style.display = "";
    if (incomingRequests) {
    incomingRequests.style.display = isAdmin ? "none" : "";
}
}
const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const department = document.getElementById("loginRole").value;
        const email = document.getElementById("loginEmail").value.trim();
        const password = document.getElementById("loginPassword").value;
        const message = document.getElementById("loginMessage");

        message.textContent = "Checking login details...";
        message.style.color = "blue";

        try {
            const response = await fetch(`${API}/auth/login`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    department,
                    email,
                    password
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Login failed");
            }

            // Save login details
            localStorage.setItem("disruptiqToken", result.token);
            localStorage.setItem("disruptiqUser", JSON.stringify(result.user));
            updateSidebarAccess(result.user);
            const departmentLabel = document.getElementById("loggedInDepartment");

if (departmentLabel) {
    departmentLabel.textContent =
        result.user.role === "Admin" ? "Admin" : result.user.department;
}
            updateSupplierPageAccess(result.user);

            message.textContent = "Login successful!";
            message.style.color = "green";

            // Hide login page
            document.getElementById("loginPage").style.display = "none";

            // Show website
            const mainContent = document.querySelector(".sidebar");

            if (mainContent) {
                mainContent.style.display = "block";
            }

            document.querySelectorAll(".page").forEach(page => {
                page.classList.add("hidden");
            });

            if (result.user.role === "Admin") {
                showPage("dashboard");

                loadSuppliers();
                loadDashboard();
                loadMaterials();
                loadDisruptions();

            } else {
              const departmentPages = {
    Supplier: "suppliers",
    Inventory: "materials",
    Production: "production"
};

showPage(departmentPages[result.user.department]);

if (result.user.department === "Supplier") {
    loadSuppliers();
    loadSupplyRequests();
}
            }

        } catch (error) {
            message.textContent = error.message;
            message.style.color = "red";
        }
    });
}

// ================= ADMIN REGISTRATION =================

// Show Admin registration page
function showAdminRegistration() {
    document.getElementById("loginPage").style.display = "none";
    document.getElementById("adminRegisterPage").style.display = "flex";
}

// Handle Admin registration
const adminRegisterForm = document.getElementById("adminRegisterForm");

if (adminRegisterForm) {

    adminRegisterForm.addEventListener("submit", async function(event) {

        event.preventDefault();

        const name = document.getElementById("adminName").value.trim();
        const email = document.getElementById("adminEmail").value.trim();
        const password = document.getElementById("adminPassword").value;
        const confirmPassword = document.getElementById("adminConfirmPassword").value;
        const message = document.getElementById("adminRegisterMessage");

        if (password !== confirmPassword) {
            message.textContent = "Passwords do not match!";
            message.style.color = "red";
            return;
        }

        message.textContent = "Creating Admin account...";
        message.style.color = "blue";

        try {

            const response = await fetch(`${API}/auth/register-admin`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name,
                    email,
                    password
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Registration failed");
            }

            alert("Admin account created successfully!");

            adminRegisterForm.reset();

            // Return to login page
            document.getElementById("adminRegisterPage").style.display = "none";
            document.getElementById("loginPage").style.display = "flex";

            document.getElementById("loginRole").value = "Admin";
            document.getElementById("loginEmail").value = email;

        } catch (error) {

            message.textContent = error.message;
            message.style.color = "red";

        }

    });

}

// ================= USER MANAGEMENT =================

// Create Department Account
const userForm = document.getElementById("userForm");

if (userForm) {
    userForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const name = document.getElementById("userName").value.trim();
        const email = document.getElementById("userEmail").value.trim();
        const password = document.getElementById("userPassword").value;
        const department = document.getElementById("userDepartment").value;
        const message = document.getElementById("userMessage");

        const token = localStorage.getItem("disruptiqToken");

        message.textContent = "Creating account...";
        message.style.color = "blue";

        try {
            const response = await fetch(`${API}/users`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    "Authorization": `Bearer ${token}`
                },
                body: JSON.stringify({
                    name,
                    email,
                    password,
                    department
                })
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(result.message || "Account creation failed");
            }

            message.textContent = result.message;
            message.style.color = "green";

            userForm.reset();

            loadDepartmentUsers();

        } catch (error) {
            message.textContent = error.message;
            message.style.color = "red";
        }
    });
}


// Load Department Users
async function loadDepartmentUsers() {

    const userList = document.getElementById("userList");

    if (!userList) return;

    const token = localStorage.getItem("disruptiqToken");

    try {
        const response = await fetch(`${API}/users`, {
            headers: {
                "Authorization": `Bearer ${token}`
            }
        });

        const users = await response.json();

        if (!response.ok) {
            throw new Error(users.message || "Unable to load users");
        }

        if (users.length === 0) {
            userList.textContent = "No department accounts created yet.";
            return;
        }

        userList.innerHTML = users.map(user => `
            <div class="panel">
                <h4>${escapeHTML(user.name)}</h4>
                <p>Email: ${escapeHTML(user.email)}</p>
                <p>Department: ${escapeHTML(user.department)}</p>
                <p>Role: ${escapeHTML(user.role)}</p>
            </div>
        `).join("");

    } catch (error) {
        userList.textContent = error.message;
    }
}


// Escape text before displaying user information
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function(char) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[char];
    });
}

// Logout User
function logoutUser() {
    localStorage.removeItem("disruptiqToken");
    localStorage.removeItem("disruptiqUser");
    window.location.reload();
}

// ===============================
// SUPPLY REQUEST MANAGEMENT
// ===============================

// Submit a new supply request
// Load suppliers into the supply request form
async function loadSupplyRequestOptions() {
    const supplierDropdown = document.getElementById("requestSupplier");

    if (!supplierDropdown) return;

    try {
        const response = await fetch(`${API}/suppliers`);

        if (!response.ok) {
            throw new Error("Unable to load suppliers");
        }

        const suppliers = await response.json();

        supplierDropdown.innerHTML =
            '<option value="">Select Supplier</option>';

        suppliers.forEach(supplier => {
            supplierDropdown.innerHTML += `
                <option value="${supplier._id}">
                    ${supplier.supplierName}
                </option>
            `;
        });

    } catch (error) {
        console.error("Supply request options:", error);
        supplierDropdown.innerHTML =
            '<option value="">Unable to load suppliers</option>';
    }
}
// Submit a new supply request
document.getElementById("supplyRequestForm")?.addEventListener("submit", async function (event) {
    event.preventDefault();

    const message = document.getElementById("supplyRequestMessage");

    const requestData = {
        supplier: document.getElementById("requestSupplier").value,
        material: document.getElementById("requestMaterial").value,
        requestedQuantity: Number(document.getElementById("requestedQuantity").value),
        requiredDeliveryDate: document.getElementById("requiredDeliveryDate").value,
        deliveryLocation: document.getElementById("deliveryLocation").value.trim(),
        instructions: document.getElementById("requestInstructions").value.trim()
    };

    try {
        const response = await fetch(`${API}/supply-requests`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify(requestData)
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Unable to create supply request");
        }

        message.textContent = "Supply request sent successfully!";
        message.style.color = "green";

        this.reset();

        await loadSupplyRequests();

    } catch (error) {
        message.textContent = error.message;
        message.style.color = "red";
    }
});


async function loadSupplyRequests() {
    const user = JSON.parse(
        localStorage.getItem("disruptiqUser") || "{}"
    );

    const isAdmin = user.role === "Admin";

    const isSupplier =
        user.role === "Supplier" ||
        (
            user.role === "Department User" &&
            user.department === "Supplier"
        );

    const requestLists = [];

    if (isAdmin) {
        const adminList = document.getElementById("supplyRequestList");
        if (adminList) requestLists.push(adminList);
    }

    if (isSupplier) {
        const supplierList = document.getElementById(
            "supplierSupplyRequestList"
        );
        if (supplierList) requestLists.push(supplierList);
    }

    if (!isAdmin && !isSupplier) return;

    requestLists.forEach(list => {
        list.innerHTML = "<p>Loading incoming requests...</p>";
    });

    try {
        const response = await fetch(`${API}/supply-requests`);
        const requests = await response.json();

        if (!response.ok) {
            throw new Error(
                requests.message || "Unable to load supply requests"
            );
        }

        if (!Array.isArray(requests)) {
            throw new Error("Invalid supply requests response");
        }

        console.log("Supply Request Data:", requests);

        // Summary cards
        const pendingCount = requests.filter(
            r => r.status === "Pending"
        ).length;

        const acceptedCount = requests.filter(
            r => r.status === "Accepted"
        ).length;

        const progressCount = requests.filter(
            r => ["Processing", "Dispatched"].includes(r.status)
        ).length;

        const deliveredCount = requests.filter(
            r => r.status === "Delivered"
        ).length;

        const pendingElement = document.getElementById("pendingRequestCount");
        const acceptedElement = document.getElementById("acceptedRequestCount");
        const progressElement = document.getElementById("progressRequestCount");
        const deliveredElement = document.getElementById("deliveredRequestCount");

        if (pendingElement) pendingElement.textContent = pendingCount;
        if (acceptedElement) acceptedElement.textContent = acceptedCount;
        if (progressElement) progressElement.textContent = progressCount;
        if (deliveredElement) deliveredElement.textContent = deliveredCount;

        // Status chart
        const chartContainer = document.getElementById("supplyRequestChart");

        if (chartContainer) {
            const statuses = [
                { name: "Pending", color: "#f59e0b" },
                { name: "Accepted", color: "#10b981" },
                { name: "Processing", color: "#3b82f6" },
                { name: "Dispatched", color: "#8b5cf6" },
                { name: "Rejected", color: "#ef4444" },
                { name: "Delivered", color: "#0f766e" }
            ];

            chartContainer.innerHTML = statuses.map(item => {
                const count = requests.filter(
                    r => r.status === item.name
                ).length;

                const percentage = requests.length
                    ? (count / requests.length) * 100
                    : 0;

                return `
                    <div style="margin-bottom:18px;">
                        <div style="
                            display:flex;
                            justify-content:space-between;
                            margin-bottom:7px;
                            font-size:14px;
                            font-weight:600;
                        ">
                            <span>${item.name}</span>
                            <span>${count} (${percentage.toFixed(1)}%)</span>
                        </div>

                        <div style="
                            width:100%;
                            height:13px;
                            background:#edf1f5;
                            border-radius:20px;
                            overflow:hidden;
                        ">
                            <div style="
                                width:${percentage}%;
                                height:100%;
                                background:${item.color};
                                border-radius:20px;
                            "></div>
                        </div>
                    </div>
                `;
            }).join("");
        }

        // Recent requests
        const recentContainer = document.getElementById(
            "recentSupplyRequests"
        );

        if (recentContainer) {
            const recentRequests = [...requests]
                .sort((a, b) =>
                    new Date(b.createdAt) - new Date(a.createdAt)
                )
                .slice(0, 5);

            recentContainer.innerHTML = recentRequests.length
                ? `
                    <div class="table-container">
                        <table>
                            <thead>
                                <tr>
                                    <th>Request Number</th>
                                    <th>Supplier</th>
                                    <th>Material</th>
                                    <th>Quantity</th>
                                    <th>Request Date</th>
                                    <th>Status</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${recentRequests.map(r => `
                                    <tr>
                                        <td>${r.requestNumber || "N/A"}</td>
                                        <td>${r.supplier?.supplierName || "N/A"}</td>
                                        <td>${r.material || "N/A"}</td>
                                        <td>${r.requestedQuantity ?? "N/A"}</td>
                                        <td>${r.createdAt
                                            ? new Date(r.createdAt).toLocaleDateString()
                                            : "N/A"}</td>
                                        <td>${r.status || "N/A"}</td>
                                    </tr>
                                `).join("")}
                            </tbody>
                        </table>
                    </div>
                `
                : "<p>No recent supply requests available.</p>";
        }

        if (requests.length === 0) {
            requestLists.forEach(list => {
                list.innerHTML = "<p>No supply requests available.</p>";
            });
            return;
        }

        // Main request table
        const tableHTML = `
            <div class="table-container">
                <table>
                    <thead>
                        <tr>
                            <th>Request No.</th>
                            <th>Supplier</th>
                            <th>Material</th>
                            <th>Quantity</th>
                            <th>Delivery Date</th>
                            <th>Location</th>
                            <th>Instructions</th>
                            <th>Status</th>
                            <th>Response</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${requests.map(request => {
                            const date = request.requiredDeliveryDate
                                ? new Date(request.requiredDeliveryDate).toLocaleDateString()
                                : "N/A";

                            let actions = "No action";

                            if (
                                isSupplier &&
                                request.status === "Pending"
                            ) {
                                actions = `
                                    <button type="button"
                                        onclick="respondToSupplyRequest('${request._id}', 'Accepted')">
                                        Accept
                                    </button>
                                    <button type="button"
                                        onclick="respondToSupplyRequest('${request._id}', 'Rejected')">
                                        Reject
                                    </button>
                                `;
                            } else if (
                                isSupplier &&
                                ["Accepted", "Processing", "Dispatched"].includes(request.status)
                            ) {
                                actions = `
                                    <select
                                        onchange="updateSupplyRequestStatus('${request._id}', this.value)">
                                        <option value="">Update Status</option>
                                        ${["Processing", "Dispatched", "Delivered"]
                                            .map(status => `
                                                <option value="${status}">
                                                    ${status}
                                                </option>
                                            `).join("")}
                                    </select>
                                `;
                            }

                            return `
                                <tr>
                                    <td>${request.requestNumber || "N/A"}</td>
                                    <td>${request.supplier?.supplierName || "N/A"}</td>
                                    <td>${request.material || "N/A"}</td>
                                    <td>${request.requestedQuantity ?? "N/A"}</td>
                                    <td>${date}</td>
                                    <td>${request.deliveryLocation || "N/A"}</td>
                                    <td>${request.instructions || "None"}</td>
                                    <td>${request.status || "N/A"}</td>
                                    <td>${request.supplierResponse || "No response"}</td>
                                    <td>${actions}</td>
                                </tr>
                            `;
                        }).join("")}
                    </tbody>
                </table>
            </div>
        `;

        requestLists.forEach(list => {
            list.innerHTML = tableHTML;
        });

    } catch (error) {
        console.error("Supply requests loading error:", error);

        requestLists.forEach(list => {
            list.textContent = error.message;
        });
    }
}

// =====================================
// SUPPLIER: RESPOND TO REQUEST
// =====================================

async function respondToSupplyRequest(requestId, status) {
    const supplierResponse = prompt(
        "Enter an optional response to the request:"
    );

    if (supplierResponse === null) return;

    try {
        const response = await fetch(
            `${API}/supply-requests/${requestId}/respond`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    status,
                    supplierResponse
                })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Unable to submit response");
        }

        alert(result.message);
        loadSupplyRequests();

    } catch (error) {
        alert(error.message);
    }
}


// =====================================
// ADMIN: UPDATE DELIVERY STATUS
// =====================================

async function updateSupplyRequestStatus(requestId, status) {
    if (!status) return;

    try {
        const response = await fetch(
            `${API}/supply-requests/${requestId}/status`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({ status })
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.message || "Unable to update status");
        }

        alert(result.message);
        loadSupplyRequests();

    } catch (error) {
        alert(error.message);
        loadSupplyRequests();
    }
}
// ================= PRODUCTION MATERIAL LOADING =================

let productionMaterials = [];

async function loadProductionMaterials() {
    const materialDropdown = document.getElementById("productionMaterial");
    const warehouseDropdown = document.getElementById("productionWarehouse");

    if (!materialDropdown || !warehouseDropdown) return;

    try {
        const response = await fetch(`${API}/materials`);

        if (!response.ok) {
            throw new Error("Unable to load materials");
        }

        productionMaterials = await response.json();

        materialDropdown.innerHTML =
            '<option value="">Select Material</option>';

        productionMaterials.forEach(material => {
            const option = document.createElement("option");

            option.value = material._id;
            option.textContent =
                `${material.materialName} (${material.materialCode})`;

            materialDropdown.appendChild(option);
        });

        warehouseDropdown.innerHTML =
            '<option value="">Select Material First</option>';

    } catch (error) {
        console.error("Production material loading error:", error);
        alert(error.message);
    }
}

// ==========================================
// LOAD STOCK RECEIPT OPTIONS
// ==========================================

let receiptMaterials = [];

async function loadStockReceiptOptions() {
    const materialDropdown = document.getElementById("receiptMaterial");
    const warehouseDropdown = document.getElementById("receiptWarehouse");

    if (!materialDropdown || !warehouseDropdown) return;

    try {
        const response = await fetch(`${API}/materials`);

        if (!response.ok) {
            throw new Error("Unable to load materials for stock receipt.");
        }

        receiptMaterials = await response.json();

        materialDropdown.innerHTML =
            '<option value="">Select Material</option>';

        receiptMaterials.forEach(material => {
            const option = document.createElement("option");
            option.value = material._id;
            option.textContent = material.materialName;
            materialDropdown.appendChild(option);
        });

        warehouseDropdown.innerHTML =
            '<option value="">Select Material First</option>';

    } catch (error) {
        console.error("Stock receipt options error:", error);
    }
}
// ================= PRODUCTION REMAINING STOCK REPORT =================

async function loadProductionRemainingStock() {

    const container = document.getElementById(
        "productionRemainingStockList"
    );

    if (!container) return;

    try {
        const response = await fetch(`${API}/materials`);

        if (!response.ok) {
            throw new Error("Unable to load remaining stock");
        }

        const materials = await response.json();

        container.innerHTML = "";

        const table = document.createElement("table");

        table.innerHTML = `
            <thead>
                <tr>
                    <th>Material</th>
                    <th>Material Code</th>
                    <th>Warehouse</th>
                    <th>Remaining Stock</th>
                </tr>
            </thead>
            <tbody></tbody>
        `;

        const tbody = table.querySelector("tbody");
        let recordCount = 0;

        materials.forEach(material => {

            (material.stockLocations || []).forEach(location => {

                const row = document.createElement("tr");

                [
                    material.materialName,
                    material.materialCode,
                    location.warehouse,
                    location.availableStock
                ].forEach(value => {
                    const cell = document.createElement("td");
                    cell.textContent = value ?? "-";
                    row.appendChild(cell);
                });

                tbody.appendChild(row);
                recordCount++;
            });
        });

        if (recordCount === 0) {
            container.textContent = "No warehouse stock records found.";
            return;
        }

        container.appendChild(table);

    } catch (error) {
        console.error("Remaining stock report error:", error);
        container.textContent = error.message;
    }
}
// Load warehouses when a material is selected
const productionMaterialDropdown =
    document.getElementById("productionMaterial");

if (productionMaterialDropdown) {
    productionMaterialDropdown.addEventListener("change", function() {

        const warehouseDropdown =
            document.getElementById("productionWarehouse");

        const availableStockInput =
            document.getElementById("productionAvailableStock");

        const selectedMaterial = productionMaterials.find(
            material => material._id === this.value
        );

        warehouseDropdown.innerHTML =
            '<option value="">Select Warehouse</option>';

        availableStockInput.value = "";

        if (!selectedMaterial) return;

        const locations = selectedMaterial.stockLocations || [];

        locations.forEach(location => {
            const option = document.createElement("option");

            option.value = location._id;
            option.textContent = location.warehouse;

            option.dataset.availableStock = location.availableStock;

            warehouseDropdown.appendChild(option);
        });

        if (locations.length === 0) {
            warehouseDropdown.innerHTML =
                '<option value="">No warehouse stock location available</option>';
        }
    });

    document.getElementById("productionWarehouse")
        .addEventListener("change", function() {

            const availableStockInput =
                document.getElementById("productionAvailableStock");

            const selectedOption =
                this.options[this.selectedIndex];

            availableStockInput.value =
                this.value
                    ? selectedOption.dataset.availableStock
                    : "";
        });
}
// ================= PRODUCTION CONSUMPTION SUBMISSION =================

const productionForm = document.getElementById("productionForm");
console.log("Production form found:", !!productionForm);

if (productionForm) {
    productionForm.addEventListener("submit", async function(event) {
        event.preventDefault();
        console.log("Production submit event triggered");

        const consumptionData = {
            material: document.getElementById("productionMaterial").value,
            stockLocation: document.getElementById("productionWarehouse").value,
            quantity: Number(
                document.getElementById("productionQuantity").value
            ),
            productionBatch: document.getElementById("productionBatch").value.trim(),
            purpose: document.getElementById("productionPurpose").value.trim()
        };

        if (
            !consumptionData.material ||
            !consumptionData.stockLocation ||
            !consumptionData.quantity ||
            !consumptionData.productionBatch
        ) {
            alert("Please complete all required fields.");
            return;
        }

        try {
            const response = await fetch(`${API}/production/consumption`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(consumptionData)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Unable to submit usage report"
                );
            }
            alert("Actual material usage reported successfully. Stock has been updated.");
            productionForm.reset();

            document.getElementById("productionWarehouse").innerHTML =
                '<option value="">Select Material First</option>';
               await loadProductionConsumption();
await loadProductionMaterials();
await loadProductionRemainingStock();
await loadMaterials();
await loadStockMISReports();
await loadDashboard();

document.getElementById("productionAvailableStock").value = "";

        } catch (error) {
            alert("Error: " + error.message);
            console.error("Production submission error:", error);
        }
    });
}


// ================= LOAD PRODUCTION USAGE REPORTS WITH CHARTS =================

async function loadProductionConsumption() {
    const list = document.getElementById("productionConsumptionList");
    const productionList = document.getElementById(
        "productionDepartmentConsumptionList"
    );

    if (!list && !productionList) return;

    try {
        const response = await fetch(`${API}/production/consumption`);

        if (!response.ok) {
            throw new Error("Unable to load production usage reports");
        }

        const records = await response.json();

        const currentUser = JSON.parse(
            localStorage.getItem("disruptiqUser") || "{}"
        );

        const canReview =
            currentUser.role === "Admin" ||
            (
                currentUser.role === "Department User" &&
                currentUser.department === "Inventory"
            );

        if (records.length === 0) {
    if (list) {
        list.innerHTML = "<p>No material usage reports found.</p>";
    }

    if (productionList) {
        productionList.innerHTML = "<p>No consumption records found.</p>";
    }

    return;
}

        list.innerHTML = `
            <table>
                <thead>
                    <tr>
                        <th>Material</th>
                        <th>Warehouse</th>
                        <th>Quantity Used</th>
                        <th>Material Usage Chart</th>
                        <th>Batch Number</th>
                        <th>Reported By</th>
                        <th>Usage Date</th>
                        <th>Status</th>
                        <th>Action</th>
                    </tr>
                </thead>

                <tbody>
                    ${records.map(record => {
                        const used = Number(record.quantity);
                        const before = Number(record.stockBeforeConsumption);
                        const remaining = Number(record.stockAfterConsumption);

                        const hasSnapshot =
                            record.stockBeforeConsumption !== undefined &&
                            record.stockBeforeConsumption !== null &&
                            record.stockAfterConsumption !== undefined &&
                            record.stockAfterConsumption !== null &&
                            before > 0 &&
                            used >= 0 &&
                            remaining >= 0;

                        const usedPercent = hasSnapshot
                            ? Math.min(100, Math.max(0, (used / before) * 100))
                            : 0;

                        const remainingPercent = hasSnapshot
                            ? Math.max(0, 100 - usedPercent)
                            : 0;

                        return `
                            <tr>
                                <td>${record.material?.materialName || "N/A"}</td>

                                <td>${record.warehouse || "N/A"}</td>

                                <td>${record.quantity}</td>

                                <td>
                                    ${
                                        hasSnapshot
                                        ? `
                                            <div style="
                                                display:flex;
                                                flex-direction:column;
                                                align-items:center;
                                                gap:8px;
                                                min-width:130px;
                                            ">
                                                <div style="
                                                    width:105px;
                                                    height:105px;
                                                    border-radius:50%;
                                                    background:conic-gradient(
                                                        #287b80 0% ${usedPercent}%,
                                                        #e3eaf0 ${usedPercent}% 100%
                                                    );
                                                    display:flex;
                                                    align-items:center;
                                                    justify-content:center;
                                                ">
                                                    <div style="
                                                        width:65px;
                                                        height:65px;
                                                        border-radius:50%;
                                                        background:white;
                                                        display:flex;
                                                        align-items:center;
                                                        justify-content:center;
                                                        flex-direction:column;
                                                    ">
                                                        <strong style="font-size:16px;">
                                                            ${usedPercent.toFixed(1)}%
                                                        </strong>
                                                        <small style="font-size:10px;">
                                                            Used
                                                        </small>
                                                    </div>
                                                </div>

                                                <div style="font-size:12px; line-height:1.8;">
                                                    <div>
                                                        <span style="color:#287b80;">●</span>
                                                        Used: ${used}
                                                    </div>
                                                    <div>
                                                        <span style="color:#b8c8d5;">●</span>
                                                        Remaining: ${remaining}
                                                    </div>
                                                    <div>
                                                        Total: ${before}
                                                    </div>
                                                </div>
                                            </div>
                                        `
                                        : `
                                            <span style="color:#888;font-size:12px;">
                                                Snapshot unavailable
                                            </span>
                                        `
                                    }
                                </td>

                                <td>${record.productionBatch || "N/A"}</td>

                                <td>${record.reportedBy?.name || "N/A"}</td>

                                <td>
                                    ${
                                        record.usageDate
                                            ? new Date(record.usageDate).toLocaleDateString()
                                            : "N/A"
                                    }
                                </td>

                                <td>${record.status}</td>

                                <td>
                                    ${
                                        canReview && record.status === "Recorded"
                                        ? `
                                            <button onclick="reviewProductionReport('${record._id}')">
                                                Review Report
                                            </button>
                                        `
                                        : "-"
                                    }
                                </td>
                            </tr>
                        `;
                    }).join("")}
                </tbody>
            </table>
                `;

        // Display the same consumption report in the Production module
        if (productionList) {
            productionList.innerHTML = list.innerHTML;
        }

    } catch (error) {
        if (list) {
            list.textContent = error.message;
        }

        if (productionList) {
            productionList.textContent = error.message;
        }
        console.error("Production usage reports error:", error);
    }
}

// Load warehouses when a material is selected
const receiptMaterialDropdown =
    document.getElementById("receiptMaterial");

if (receiptMaterialDropdown) {
    receiptMaterialDropdown.addEventListener("change", function() {
        const warehouseDropdown =
            document.getElementById("receiptWarehouse");

        const selectedMaterial = receiptMaterials.find(
            material => material._id === this.value
        );

        warehouseDropdown.innerHTML =
            '<option value="">Select Warehouse</option>';

        if (!selectedMaterial) return;

        (selectedMaterial.stockLocations || []).forEach(location => {
            const option = document.createElement("option");

            option.value = location._id;
            option.textContent =
                `${location.warehouse} (Current Stock: ${location.availableStock})`;

            warehouseDropdown.appendChild(option);
        });

        if (!selectedMaterial.stockLocations?.length) {
            warehouseDropdown.innerHTML =
                '<option value="">No warehouse available</option>';
        }
    });
}
// ==========================================
// SUBMIT STOCK RECEIPT
// ==========================================

const stockReceiptForm = document.getElementById("stockReceiptForm");

if (stockReceiptForm) {
    stockReceiptForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const receiptData = {
            material: document.getElementById("receiptMaterial").value,
            stockLocation: document.getElementById("receiptWarehouse").value,
            receivedQuantity: Number(
                document.getElementById("receivedQuantity").value
            ),
            defectiveQuantity: Number(
                document.getElementById("defectiveQuantity").value
            ),
            deliveryReference: document.getElementById("deliveryReference").value.trim(),
            remarks: document.getElementById("receiptRemarks").value.trim()
        };

        if (
            !receiptData.material ||
            !receiptData.stockLocation ||
            receiptData.receivedQuantity <= 0 ||
            receiptData.defectiveQuantity < 0 ||
            receiptData.defectiveQuantity > receiptData.receivedQuantity ||
            !receiptData.deliveryReference
        ) {
            alert("Please enter valid stock receipt details.");
            return;
        }

        try {
            const response = await fetch(`${API}/stock-receipts`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(receiptData)
            });

            const result = await response.json();

            if (!response.ok) {
                throw new Error(
                    result.message || "Unable to record stock receipt."
                );
            }

            alert(
                "Stock receipt recorded successfully!\n" +
                "Usable quantity added: " + result.usableQuantity
            );

            stockReceiptForm.reset();

            await loadStockReceiptOptions();
            await loadStockReceipts();
            await loadMaterials();
            await loadDashboard();

        } catch (error) {
            console.error("Stock receipt error:", error);
            alert("Error: " + error.message);
        }
    });
}
// ==========================================
// LOAD STOCK RECEIPT HISTORY
// ==========================================

async function loadStockReceipts() {
    const receiptList = document.getElementById("stockReceiptList");

    if (!receiptList) return;

    try {
        receiptList.innerHTML = "Loading stock receipt history...";

        const response = await fetch(`${API}/stock-receipts`);

        if (!response.ok) {
            throw new Error("Unable to load stock receipt history.");
        }

        const receipts = await response.json();

        if (!receipts.length) {
            receiptList.innerHTML = "<p>No stock receipts recorded yet.</p>";
            return;
        }

        let tableHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Material</th>
                        <th>Warehouse</th>
                        <th>Supplier</th>
                        <th>Delivery Reference</th>
                        <th>Received</th>
                        <th>Defective</th>
                        <th>Usable</th>
                        <th>Recorded By</th>
                        <th>Date</th>
                    </tr>
                </thead>
                <tbody>
        `;

        receipts.forEach(receipt => {
            tableHTML += `
                <tr>
                    <td>${receipt.material?.materialName || "N/A"}</td>
                    <td>${receipt.warehouse || "N/A"}</td>
                    <td>${receipt.supplier?.supplierName || "N/A"}</td>
                    <td>${receipt.deliveryReference || "N/A"}</td>
                    <td>${receipt.receivedQuantity}</td>
                    <td>${receipt.defectiveQuantity}</td>
                    <td>${receipt.usableQuantity}</td>
                    <td>${receipt.recordedBy?.name || "N/A"}</td>
                    <td>${new Date(receipt.createdAt).toLocaleDateString()}</td>
                </tr>
            `;
        });

        tableHTML += `
                </tbody>
            </table>
        `;

        receiptList.innerHTML = tableHTML;

    } catch (error) {
        console.error("Stock receipt history error:", error);
        receiptList.innerHTML =
            `<p>Unable to load stock receipt history: ${error.message}</p>`;
    }
}

// =====================================
// ADMIN STOCK MOVEMENT MIS REPORTS
// =====================================

async function loadStockMISReports() {
    try {
        const [receiptResponse, consumptionResponse, materialResponse] =
            await Promise.all([
                fetch(`${API}/stock-receipts`),
                fetch(`${API}/production/consumption`),
                fetch(`${API}/materials`)
            ]);

        if (!receiptResponse.ok ||
            !consumptionResponse.ok ||
            !materialResponse.ok) {
            throw new Error("Unable to load stock MIS reports");
        }

        const receipts = await receiptResponse.json();
        const consumptions = await consumptionResponse.json();
        const materials = await materialResponse.json();

        const totalReceived = receipts.reduce(
            (sum, item) => sum + Number(item.receivedQuantity || 0), 0
        );

        const totalDefective = receipts.reduce(
            (sum, item) => sum + Number(item.defectiveQuantity || 0), 0
        );

        const totalConsumed = consumptions
    .filter(item =>
        ["Recorded", "Reviewed", "Approved"].includes(item.status)
    )
    .reduce((sum, item) => sum + Number(item.quantity || 0), 0);

        let totalRemaining = 0;
        const warehouseTotals = {};

        materials.forEach(material => {
            (material.stockLocations || []).forEach(location => {
                const stock = Number(location.availableStock || 0);

                totalRemaining += stock;

                const warehouse = location.warehouse || "Unknown";

                warehouseTotals[warehouse] =
                    (warehouseTotals[warehouse] || 0) + stock;
            });

            // Support older materials without stockLocations
            if (!material.stockLocations?.length && material.warehouse) {
                const stock = Number(material.availableStock || 0);

                totalRemaining += stock;

                warehouseTotals[material.warehouse] =
                    (warehouseTotals[material.warehouse] || 0) + stock;
            }
        });

        const formatNumber = value => value.toLocaleString("en-IN");

        // Update summary cards
        const summaries = {
            misReceivedStock: totalReceived,
            misDefectiveStock: totalDefective,
            misConsumedStock: totalConsumed,
            misRemainingStock: totalRemaining
        };

        Object.entries(summaries).forEach(([id, value]) => {
            const element = document.getElementById(id);
            if (element) element.textContent = formatNumber(value);
        });

        // Stock movement graphical report
        const movementChart = document.getElementById("stockMovementChart");

        if (movementChart) {
            const movementData = [
                { label: "Received Stock", value: totalReceived, color: "#2563eb" },
                { label: "Defective Stock", value: totalDefective, color: "#dc2626" },
                { label: "Production Consumption", value: totalConsumed, color: "#d97706" },
                { label: "Remaining Usable Stock", value: totalRemaining, color: "#16a34a" }
            ];

            const maxValue = Math.max(
                ...movementData.map(item => item.value),
                1
            );

            movementChart.innerHTML = movementData.map(item => `
                <div style="margin: 18px 0;">
                    <div style="display:flex;justify-content:space-between;gap:12px;margin-bottom:7px;">
                        <strong>${item.label}</strong>
                        <strong>${formatNumber(item.value)}</strong>
                    </div>

                    <div style="height:16px;background:#e5e7eb;border-radius:20px;overflow:hidden;">
                        <div style="
                            width:${(item.value / maxValue) * 100}%;
                            height:100%;
                            background:${item.color};
                            border-radius:20px;
                            transition:width 0.5s ease;">
                        </div>
                    </div>
                </div>
            `).join("");
        }

        // Warehouse-wise stock graphical report
        const warehouseChart = document.getElementById("warehouseStockChart");

        if (warehouseChart) {
            const warehouseData = Object.entries(warehouseTotals);

            if (warehouseData.length === 0) {
                warehouseChart.innerHTML = "<p>No warehouse stock available.</p>";
            } else {
                const maxWarehouseStock = Math.max(
                    ...warehouseData.map(item => item[1]),
                    1
                );

                warehouseChart.innerHTML = warehouseData.map(([name, stock]) => `
                    <div style="margin:18px 0;">
                        <div style="display:flex;justify-content:space-between;gap:12px;margin-bottom:7px;">
                            <strong>${escapeHTML(name)}</strong>
                            <strong>${formatNumber(stock)} units</strong>
                        </div>

                        <div style="height:18px;background:#e5e7eb;border-radius:20px;overflow:hidden;">
                            <div style="
                                width:${(stock / maxWarehouseStock) * 100}%;
                                height:100%;
                                background:#0d9488;
                                border-radius:20px;
                                transition:width 0.5s ease;">
                            </div>
                        </div>
                    </div>
                `).join("");
            }
        }

    } catch (error) {
        console.error("Stock MIS report error:", error);

        const movementChart = document.getElementById("stockMovementChart");

        if (movementChart) {
            movementChart.textContent = "Unable to load stock movement report.";
        }
    }
}

async function reviewProductionReport(reportId) {

    if (!confirm("Are you sure you want to mark this usage report as reviewed?")) {
        return;
    }

    try {
        const response = await fetch(
            `${API}/production/consumption/${reportId}/review`,
            {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                }
            }
        );

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.message || "Unable to review usage report"
            );
        }

        alert(result.message || "Material usage report reviewed successfully");

        await loadProductionConsumption();

    } catch (error) {
        console.error("Production review error:", error);
        alert(error.message);
    }
}
