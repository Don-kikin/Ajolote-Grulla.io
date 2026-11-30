/* ==========================================
   CHATBOT - AJOLOTE Y GRULLA
   Componente global del asistente virtual
   ========================================== */

export function renderChatbot() {

    // Configuración del backend
    const API_URL = "http://localhost:8080/api/chat";


    // Clave para guardar la conversación durante la sesión
    const STORAGE_KEY = "ajolote-chatbot-messages";

    // Historial de mensajes
    let conversationHistory = [];
    const initialMessage = {
    role: "assistant",
    content: "¡Hola! ¿Qué estás buscando hoy?"
    };

    // Evitar crear el chatbot más de una vez
    if (document.getElementById("chatbot-container")) {
        return;
    }

    // Contenedor principal
    const chatbot = document.createElement("div");
    chatbot.id = "chatbot-container";
    chatbot.className = "chatbot-container";

    chatbot.innerHTML = `

        <div class="chatbot-tooltip">
            ¡Hola! ¿Te ayudo a encontrar algo?
        </div>

        <button
         id="chatbot-toggle"
         class="chatbot-toggle"
         type="button"
         aria-label="Abrir asistente virtual"
         aria-expanded="false"
        >

         <video autoplay muted loop playsinline>
             <source src="./assets/videos_axo/hola.mp4" type="video/mp4">
            </video>
        </button>

        <section
            id="chatbot-window"
            class="chatbot-window"
            aria-label="Asistente virtual"
            hidden
        >
            <header class="chatbot-header">
                <div>
                    <h2>¡Hola! Soy tu asistente</h2>
                    <p>Estoy aquí para ayudarte</p>
                </div>

                <button
                    id="chatbot-close"
                    type="button"
                    aria-label="Cerrar chat"
                >
                    <i class="bi bi-x-lg"></i>
                </button>
            </header>

            <div id="chatbot-messages" class="chatbot-messages"></div>

            <form id="chatbot-form" class="chatbot-form">
                <input
                    id="chatbot-input"
                    type="text"
                    placeholder="Escribe tu pregunta..."
                    aria-label="Escribe tu pregunta"
                    autocomplete="off"
                    required
                >

                <button type="submit" aria-label="Enviar mensaje">
                    <i class="bi bi-send-fill"></i>
                </button>
            </form>
        </section>
    `;

    document.body.appendChild(chatbot);

        // Elementos del chatbot
    const toggle = document.getElementById("chatbot-toggle");
    const close = document.getElementById("chatbot-close");
    const windowChat = document.getElementById("chatbot-window");
    const form = document.getElementById("chatbot-form");
    const input = document.getElementById("chatbot-input");
    const messages = document.getElementById("chatbot-messages");
    // Recuperar conversación guardada
    const savedMessages = sessionStorage.getItem(STORAGE_KEY);

    if (savedMessages) {
    try {
        conversationHistory = JSON.parse(savedMessages);
    } catch (error) {
        console.error("Error al recuperar la conversación:", error);
        conversationHistory = [];
    }
    }

    // Iniciar conversación si no existe historial
    if (conversationHistory.length === 0) {
        conversationHistory.push(initialMessage);

        sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(conversationHistory)
        );
    }

    // Mostrar mensajes recuperados
    if (conversationHistory.length > 0) {

        messages.innerHTML = "";

        conversationHistory.forEach((message) => {

        const messageElement = document.createElement("div");

        messageElement.className = message.role === "user"
            ? "chatbot-message chatbot-message-user"
            : "chatbot-message chatbot-message-bot";

        messageElement.textContent = message.content;

        messages.appendChild(messageElement);
    });

    messages.scrollTop = messages.scrollHeight;

    }

    // Abrir chatbot
    toggle.addEventListener("click", () => {
        windowChat.hidden = false;
        toggle.setAttribute("aria-expanded", "true");

        document.querySelector(".chatbot-tooltip").style.display = "none";

        input.focus();
    });

    // Cerrar chatbot
    close.addEventListener("click", () => {
        windowChat.hidden = true;
        toggle.setAttribute("aria-expanded", "false");
    });

    
    // Enviar mensajes
    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const userMessage = input.value.trim();

        if (userMessage === "") {
            return;
        }

        // Mostrar mensaje del usuario
        const messageElement = document.createElement("div");
        messageElement.className = "chatbot-message chatbot-message-user";
        messageElement.textContent = userMessage;

        messages.appendChild(messageElement);

        // Guardar mensaje en el historial
        conversationHistory.push({
            role: "user",
            content: userMessage
        });

        // Actualizar almacenamiento de la sesión
        sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(conversationHistory)
        );

        // Limpiar campo
        input.value = "";

        // Bajar automáticamente al último mensaje
        messages.scrollTop = messages.scrollHeight;

        try {
            // Enviar mensaje al backend
            const response = await fetch(API_URL, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    message: userMessage
                })
            });

            if (!response.ok) {
                throw new Error("Error al comunicarse con el servidor");
            }

            // Obtener respuesta del backend
            const data = await response.json();

            if (!data.reply) {
                throw new Error("El servidor no devolvió una respuesta");
            }

            // Mostrar respuesta del asistente
            const assistantElement = document.createElement("div");
            assistantElement.className = "chatbot-message chatbot-message-bot";
            assistantElement.textContent = data.reply;

            messages.appendChild(assistantElement);

            // Guardar respuesta en el historial
            conversationHistory.push({
                role: "assistant",
                content: data.reply
            });

            sessionStorage.setItem(
                STORAGE_KEY,
                JSON.stringify(conversationHistory)
            );

            messages.scrollTop = messages.scrollHeight;

        } catch (error) {
            console.error("Error en el chatbot:", error);

            const errorElement = document.createElement("div");
            errorElement.className = "chatbot-message chatbot-message-bot";
            errorElement.textContent = "No pude conectar con el servidor. Inténtalo nuevamente.";

            messages.appendChild(errorElement);
            messages.scrollTop = messages.scrollHeight;
        }
    });

}