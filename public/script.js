const form = document.getElementById('chat-form');
const input = document.getElementById('user-input'); // This is now a textarea
const chatBox = document.getElementById('chat-box');
const submitButton = form.querySelector('button');

/**
 * Renders a message from the bot, parsing basic markdown for rich text,
 * adding copy buttons to code blocks, and applying syntax highlighting.
 * @param {HTMLElement} element The HTML element to render the content into.
 * @param {string} text The raw text from the AI.
 */
function renderBotMessage(element, text) {
    // Clear previous content
    element.innerHTML = '';

    // A simple markdown-to-HTML parser.
    let html = text
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/```(\w*)\n([\s\S]+?)```/g, (match, lang, code) => {
            const escapedCode = code.trim();
            // The 'language-...' class is used by highlight.js
            return `<div class="code-block-wrapper">
                        <pre><code class="language-${lang || 'plaintext'}">${escapedCode}</code></pre>
                        <button class="copy-btn">Copy</button>
                    </div>`;
        })
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/\n/g, '<br>');

    element.innerHTML = html;

    // Apply syntax highlighting to the new code blocks
    element.querySelectorAll('pre code').forEach((block) => {
        hljs.highlightElement(block);
    });

    // Add event listeners to all new copy buttons within the message.
    element.querySelectorAll('.copy-btn').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const wrapper = e.target.closest('.code-block-wrapper');
            const code = wrapper.querySelector('pre code');
            navigator.clipboard.writeText(code.textContent).then(() => {
                btn.textContent = 'Copied!';
                setTimeout(() => { btn.textContent = 'Copy'; }, 2000);
            }).catch(err => {
                console.error('Failed to copy code: ', err);
            });
        });
    });
}

// --- Event Listener for Auto-Resizing Textarea ---
input.addEventListener('input', () => {
    input.style.height = 'auto'; // Reset height
    input.style.height = `${input.scrollHeight}px`; // Set to scroll height
});

// --- Event Listener for Enter-to-Submit ---
input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault(); // Prevent new line
        form.dispatchEvent(new Event('submit', { cancelable: true })); // Trigger form submission
    }
});


form.addEventListener('submit', async function (e) {
  e.preventDefault();

  const userMessage = input.value.trim();
  if (!userMessage) return;

  // Disable form controls
  input.disabled = true;
  submitButton.disabled = true;

  appendMessage('user', userMessage);
  input.value = '';
  input.style.height = 'auto'; // Reset textarea height after submit

  const botMessageElement = appendMessage('bot', 'Thinking...');

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversation: [{ role: 'user', content: userMessage }] }),
    });

    if (!response.ok) {
      throw new Error(`Server responded with status: ${response.status}`);
    }

    const data = await response.json();
    const contentElement = botMessageElement.querySelector('.message-content');

    if (!contentElement) return;

    if (data && data.result) {
      renderBotMessage(contentElement, data.result);
    } else {
      renderBotMessage(contentElement, 'Sorry, no response received.');
    }
  } catch (error) {
    console.error('Error fetching response:', error);
    const contentElement = botMessageElement.querySelector('.message-content');
    if (contentElement) {
        renderBotMessage(contentElement, 'Failed to get response from server.');
    }
  } finally {
    // Re-enable form controls
    input.disabled = false;
    submitButton.disabled = false;
    input.focus();
    chatBox.scrollTop = chatBox.scrollHeight;
  }
});

function appendMessage(sender, text) {
  const messageWrapper = document.createElement('div');
  messageWrapper.classList.add('message', `${sender}-message`);

  const messageContent = document.createElement('div');
  messageContent.classList.add('message-content');

  if (sender === 'bot' && text === 'Thinking...') {
    messageContent.innerHTML = `<div class="thinking-indicator"><span></span><span></span><span></span></div>`;
  } else {
    messageContent.textContent = text;
  }

  messageWrapper.appendChild(messageContent);
  chatBox.appendChild(messageWrapper);
  chatBox.scrollTop = chatBox.scrollHeight;
  return messageWrapper;
}
