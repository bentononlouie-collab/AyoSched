// SHOW / HIDE PASSWORD
const togglePassword = document.getElementById("togglePassword");
const passwordInput = document.getElementById("password");

togglePassword.addEventListener("click", function () {

    const isHidden = passwordInput.type === "password";

    passwordInput.type = isHidden ? "text" : "password";

    togglePassword.classList.toggle("fa-eye", !isHidden);
    togglePassword.classList.toggle("fa-eye-slash", isHidden);

});

const loginPopup = document.getElementById("loginPopup");
const loginAnimation = document.getElementById("loginAnimation");
const loginTitle = document.getElementById("loginTitle");
const loginMessage = document.getElementById("loginMessage");

function showLoginLoading() {
    loginPopup.classList.add("show");

    loginAnimation.innerHTML = `
        <div class="login-spinner"></div>
    `;

    loginTitle.textContent = "Checking Account";
    loginMessage.textContent = "Please wait...";
}

function showLoginSuccess() {
    loginAnimation.innerHTML = `
        <div class="login-icon login-success">✓</div>
    `;

    loginTitle.textContent = "Login Successful!";
    loginMessage.textContent = "Welcome to AyoSched.";
}

function showLoginError(message) {
    loginAnimation.innerHTML = `
        <div class="login-icon login-error">✕</div>
    `;

    loginTitle.textContent = "Login Failed";
    loginMessage.textContent = message;
}

document.getElementById("loginForm").addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;

    showLoginLoading();

    try {
        const response = await fetch("https://ayosched.onrender.com/api/admin/login", {
            method: "POST",
            credentials: "include",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                email: email,
                password: password
            })
        });

        const result = await response.json();

        if (response.ok) {

            localStorage.setItem("firstName", result.firstName);
            localStorage.setItem("role", result.role);

            if (result.role === "student") {
                localStorage.setItem("studentId", result.studentId);
                localStorage.setItem("fullName", result.fullName);
                localStorage.setItem("email", result.email);

                showLoginSuccess();

            setTimeout(() => {
                window.location.href = "DASHBOARD.html";
            }, 1000);
            }
            

            if (result.role === "admin") {
                localStorage.setItem("adminId", result.adminId);
                localStorage.setItem("fullName", result.fullName);
                localStorage.setItem("email", result.email);

                showLoginSuccess();

            setTimeout(() => {
                window.location.href = "ADMIN.html";
            }, 1000);
            }

            

        } else {
            showLoginError(result.message || "Incorrect email or password.");

            setTimeout(() => {
                loginPopup.classList.remove("show");
            }, 1800);
        }

    } catch (error) {
        console.error("Login Error:", error);

        showLoginError("Unable to connect to the server.");

        setTimeout(() => {
            loginPopup.classList.remove("show");
        }, 1800);
    }
});

// GOOGLE LOGIN
const googleLoginBtn = document.getElementById("googleLoginBtn");
console.log("Google button found: ", googleLoginBtn);

googleLoginBtn.addEventListener("click", function () {

    if (!window.google || !google.accounts || !google.accounts.id) {
        showLoginError("Google Sign-In is still loading. Please try again.");
        return;
    }

    google.accounts.id.initialize({
        client_id: "134969794620-49jq96si990llq5daujbendcq9ms3o36.apps.googleusercontent.com",
        callback: handleGoogleLogin,
        auto_select: false
    });

    google.accounts.id.prompt();
});

async function handleGoogleLogin(response) {

    showLoginLoading();

    try {
        const result = await fetch("https://ayosched.onrender.com/api/student/google-login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            credentials: "include",
            body: JSON.stringify({
                credential: response.credential
            })
        });

        const data = await result.json();

        if (!result.ok) {
            throw new Error(data.message || "Google login failed.");
        }

        if (data.role !== "student") {
            throw new Error("Google login is currently available for student accounts only.");
        }

        localStorage.setItem("firstName", data.firstName);
        localStorage.setItem("role", data.role);
        localStorage.setItem("studentId", data.studentId);
        localStorage.setItem("fullName", data.fullName);
        localStorage.setItem("email", data.email);

        showLoginSuccess();

        setTimeout(() => {
            window.location.href = "DASHBOARD.html";
        }, 1000);

    } catch (error) {
        showLoginError(error.message || "Unable to sign in with Google.");
    }
}