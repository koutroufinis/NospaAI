(function() {
    const chatBox = document.getElementById('chatBox');
    const userInput = document.getElementById('userInput');
    const sendBtn = document.getElementById('sendBtn');
    const stopBtn = document.getElementById('stopBtn');
    const clearBtn = document.getElementById('clearBtn');
    const modelSelector = document.getElementById('modelSelector');

    let currentController = null;
    let typewriterInterval = null;
    let isTyping = false;
    let currentBotMessageDiv = null;

    function addMessage(text, sender, isError = false) {
        const div = document.createElement('div');
        div.className = `message ${sender}`;
        if (isError) div.classList.add('error');
        div.textContent = text;
        chatBox.appendChild(div);
        chatBox.scrollTop = chatBox.scrollHeight;
        return div;
    }

    function showTyping() {
        const div = document.createElement('div');
        div.className = 'typing';
        div.id = 'typingIndicator';
        div.innerHTML = `
            <span></span><span></span><span></span>
            <span class="typing-text">thinking</span>
        `;
        chatBox.appendChild(div);
        chatBox.scrollTop = chatBox.scrollHeight;
    }

    function hideTyping() {
        const el = document.getElementById('typingIndicator');
        if (el) el.remove();
    }

    function stopTypewriter() {
        if (typewriterInterval) {
            clearInterval(typewriterInterval);
            typewriterInterval = null;
        }
        isTyping = false;
        if (currentBotMessageDiv) {
            const cursor = currentBotMessageDiv.querySelector('.typing-cursor');
            if (cursor) cursor.remove();
            currentBotMessageDiv = null;
        }
    }

    function typeMessage(text, sender, delay = 18) {
        stopTypewriter();
        const div = document.createElement('div');
        div.className = `message ${sender}`;
        chatBox.appendChild(div);
        chatBox.scrollTop = chatBox.scrollHeight;
        currentBotMessageDiv = div;

        let index = 0;
        const chars = text.split('');
        const cursorSpan = document.createElement('span');
        cursorSpan.className = 'typing-cursor';
        div.appendChild(cursorSpan);
        isTyping = true;

        typewriterInterval = setInterval(() => {
            if (index < chars.length) {
                const charNode = document.createTextNode(chars[index]);
                div.insertBefore(charNode, cursorSpan);
                index++;
                chatBox.scrollTop = chatBox.scrollHeight;
            } else {
                stopTypewriter();
                if (cursorSpan.parentNode) cursorSpan.remove();
                setLoadingState(false);
                userInput.focus();
            }
        }, delay);
    }

    function setLoadingState(loading) {
        userInput.disabled = loading;
        sendBtn.disabled = loading;
        if (loading) {
            stopBtn.classList.add('visible');
            sendBtn.textContent = 'Sending';
        } else {
            stopBtn.classList.remove('visible');
            sendBtn.textContent = 'Send';
            if (!isTyping) userInput.focus();
        }
    }

    async function sendMessage() {
        const msg = userInput.value.trim();
        if (!msg || sendBtn.disabled || isTyping) return;

        stopTypewriter();
        userInput.value = '';
        addMessage(msg, 'user');
        showTyping();
        setLoadingState(true);

        const model = modelSelector.value;
        currentController = new AbortController();
        const signal = currentController.signal;

        try {
            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ message: msg, model: model }),
                signal: signal
            });

            hideTyping();
            const data = await response.json();

            if (response.ok) {
                typeMessage(data.response, 'bot', 18);
            } else {
                addMessage('Error: ' + (data.error || 'Server error'), 'bot', true);
                setLoadingState(false);
            }
        } catch (error) {
            hideTyping();
            if (error.name === 'AbortError') {
                addMessage('Stopped by user.', 'bot', true);
            } else {
                addMessage('Network error: ' + error.message, 'bot', true);
            }
            setLoadingState(false);
        } finally {
            currentController = null;
            if (!isTyping) setLoadingState(false);
        }
    }

    function stopGeneration() {
        if (currentController) {
            currentController.abort();
            currentController = null;
        }
        if (isTyping) {
            stopTypewriter();
            if (currentBotMessageDiv) {
                const stopped = document.createTextNode(' (stopped)');
                currentBotMessageDiv.appendChild(stopped);
                const cursor = currentBotMessageDiv.querySelector('.typing-cursor');
                if (cursor) cursor.remove();
                currentBotMessageDiv = null;
            }
            setLoadingState(false);
            userInput.focus();
        }
        hideTyping();
    }

    async function clearHistory() {
        if (!confirm('Clear the conversation?')) return;
        try {
            await fetch('/api/clear', { method: 'POST' });
            while (chatBox.children.length > 1) {
                chatBox.removeChild(chatBox.lastChild);
            }
            addMessage('Conversation cleared.', 'bot');
            stopTypewriter();
            setLoadingState(false);
        } catch (e) {
            alert('Could not clear: ' + e.message);
        }
    }

    sendBtn.addEventListener('click', sendMessage);
    userInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            sendMessage();
        }
    });
    stopBtn.addEventListener('click', stopGeneration);
    clearBtn.addEventListener('click', clearHistory);

    userInput.focus();
})();