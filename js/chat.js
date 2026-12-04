

import { supabase } from "./supabase.js";

let currentUser = null;
let selectedUser = null;
let realtimeChannel = null;

const messagesContainer = document.getElementById("messages");
const messageForm = document.getElementById("messageForm");
const messageInput = document.getElementById("messageInput");
const searchInput = document.getElementById("searchUsername");
const searchButton = document.getElementById("searchButton");
const searchResults = document.getElementById("searchResults");

// CHECK LOGIN
async function initializeChat() {
    const { data, error } = await supabase.auth.getUser();

    if (error || !data.user) {
        window.location.href = "login.html";
        return;
    }

    currentUser = data.user;

    const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, username")
        .eq("id", currentUser.id)
        .single();

    if (!profile) {
        alert("Your user profile could not be loaded.");
        return;
    }

    document.getElementById("currentUser").textContent =
        profile.full_name + " (@" + profile.username + ")";

    startRealtime();
}


// SEARCH USERS
searchButton.addEventListener("click", searchUsers);

searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
        e.preventDefault();
        searchUsers();
    }
});

async function searchUsers() {
    const username = searchInput.value.trim().toLowerCase();

    searchResults.replaceChildren();

    if (!username) {
        searchResults.textContent = "Enter a username.";
        return;
    }

    const { data, error } = await supabase
        .from("profiles")
        .select("id, full_name, username")
        .ilike("username", `%${username}%`)
        .neq("id", currentUser.id)
        .limit(20);

    if (error) {
        searchResults.textContent = error.message;
        return;
    }

    if (!data.length) {
        searchResults.textContent = "No users found.";
        return;
    }

    data.forEach(user => {
        const button = document.createElement("button");

        button.className = "user-result";
        button.textContent =
            user.full_name + " (@" + user.username + ")";

        button.addEventListener("click", () => {
            openConversation(user);
        });

        searchResults.appendChild(button);
    });
}


// OPEN CONVERSATION
async function openConversation(user) {
    selectedUser = user;

    document.getElementById("chatUsername").textContent =
        user.full_name + " (@" + user.username + ")";

    document.getElementById("onlineStatus").textContent =
        "Private conversation";

    document.getElementById("selectedUser").textContent =
        "Chatting with " + user.username;

    messageInput.disabled = false;
    document.getElementById("sendButton").disabled = false;

    await loadMessages();
}


// LOAD CONVERSATION HISTORY
async function loadMessages() {
    if (!selectedUser) return;

    const { data, error } = await supabase
        .from("messages")
        .select("*")
        .or(
            `and(sender_id.eq.${currentUser.id},receiver_id.eq.${selectedUser.id}),and(sender_id.eq.${selectedUser.id},receiver_id.eq.${currentUser.id})`
        )
        .order("created_at", { ascending: true });

    if (error) {
        console.error(error);
        messagesContainer.textContent =
            "Unable to load messages.";
        return;
    }

    messagesContainer.replaceChildren();

    if (!data.length) {
        messagesContainer.textContent =
            "No messages yet. Say hello!";
    }

    for (const message of data) {
        displayMessage(message);
    }

    // Mark received messages as read
    const unreadIds = data
        .filter(message =>
            message.receiver_id === currentUser.id &&
            message.status !== "read"
        )
        .map(message => message.id);

    if (unreadIds.length) {
        const { error: updateError } = await supabase
            .from("messages")
            .update({ status: "read" })
            .in("id", unreadIds);

        if (updateError) {
            console.error("Read status update failed:", updateError);
        }
    }

    messagesContainer.scrollTop =
        messagesContainer.scrollHeight;
}


// DISPLAY MESSAGE
function displayMessage(message) {
    const div = document.createElement("div");

    const isMine = message.sender_id === currentUser.id;

    div.className = isMine
        ? "message sent"
        : "message received";

    const content = document.createElement("p");
    content.textContent = message.content;

    const details = document.createElement("small");

    const time = new Date(message.created_at)
        .toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        });

    details.textContent = isMine
        ? `${time} · ${message.status}`
        : time;

    div.appendChild(content);
    div.appendChild(details);

    messagesContainer.appendChild(div);
}


// SEND MESSAGE
messageForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (!selectedUser) {
        alert("Please select a user first.");
        return;
    }

    const content = messageInput.value.trim();

    if (!content) return;

    messageInput.disabled = true;

    const { error } = await supabase
        .from("messages")
        .insert({
            sender_id: currentUser.id,
            receiver_id: selectedUser.id,
            content: content
        });

    messageInput.disabled = false;

    if (error) {
        alert("Message could not be sent: " + error.message);
        return;
    }

    messageInput.value = "";
    messageInput.focus();

    await loadMessages();
});


// REAL-TIME MESSAGE LISTENER
function startRealtime() {
    realtimeChannel = supabase
        .channel("online-chat-" + currentUser.id)
        .on(
            "postgres_changes",
            {
                event: "*",
                schema: "public",
                table: "messages"
            },
            async (payload) => {

                if (!selectedUser) return;

                const message =
                    payload.new || payload.old;

                if (
                    message.sender_id === selectedUser.id ||
                    message.receiver_id === selectedUser.id
                ) {
                    await loadMessages();
                }
            }
        )
        .subscribe();
}


// CLEAN UP REALTIME WHEN LEAVING
window.addEventListener("beforeunload", () => {
    if (realtimeChannel) {
        supabase.removeChannel(realtimeChannel);
    }
});


// START APPLICATION
initializeChat();
