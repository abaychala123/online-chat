

import { supabase } from "./supabase.js";

// REGISTRATION
const registerForm = document.getElementById("registerForm");

if (registerForm) {
    registerForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const message = document.getElementById("message");

        const fullName = document.getElementById("fullName")
            .value.trim();

        const email = document.getElementById("email")
            .value.trim();

        const username = document.getElementById("username")
            .value.trim().toLowerCase();

        const password = document.getElementById("password")
            .value;

        const confirmPassword =
            document.getElementById("confirmPassword").value;

        if (!/^[a-z0-9_]{3,20}$/.test(username)) {
            message.textContent =
                "Username must be 3-20 characters using letters, numbers or underscores.";
            return;
        }

        if (password !== confirmPassword) {
            message.textContent = "Passwords do not match.";
            return;
        }

        if (password.length < 8) {
            message.textContent =
                "Password must contain at least 8 characters.";
            return;
        }

        message.textContent = "Creating your account...";

        const { data, error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: fullName,
                    username: username
                }
            }
        });

        if (error) {
            message.textContent = error.message;
            return;
        }

        if (data.session) {
            window.location.href = "chat.html";
        } else {
            message.textContent =
                "Account created. Check your email to confirm your account before logging in.";
        }
    });
}


// LOGIN
const loginForm = document.getElementById("loginForm");

if (loginForm) {
    loginForm.addEventListener("submit", async (e) => {
        e.preventDefault();

        const message = document.getElementById("message");

        const email = document.getElementById("loginEmail")
            .value.trim();

        const password = document.getElementById("loginPassword")
            .value;

        message.textContent = "Logging in...";

        const { error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            message.textContent = error.message;
            return;
        }

        window.location.href = "chat.html";
    });
}


// LOGOUT
const logoutButton = document.getElementById("logoutButton");

if (logoutButton) {
    logoutButton.addEventListener("click", async () => {
        const { error } = await supabase.auth.signOut();

        if (error) {
            alert(error.message);
            return;
        }

        window.location.href = "login.html";
    });
}
