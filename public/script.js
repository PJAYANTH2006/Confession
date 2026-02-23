document.addEventListener('DOMContentLoaded', () => {
    const confessionsFeed = document.getElementById('confessions-feed');
    const postBtn = document.getElementById('post-btn');
    const postModal = document.getElementById('post-modal');
    const closeModal = document.querySelector('.close-btn');
    const confessionForm = document.getElementById('confession-form');
    const searchBar = document.getElementById('search-bar');
    let allConfessions = []; // Cache for live search

    const authModal = document.getElementById('auth-modal');
    const closeAuthModal = document.querySelector('.close-btn-auth');
    const authForm = document.getElementById('auth-form');
    const charCounter = document.getElementById('current-chars');
    const confessionTextarea = document.getElementById('confession-text');

    // Toast Notification Utility
    const showToast = (message, type = 'info') => {
        let container = document.querySelector('.toast-container');
        if (!container) {
            container = document.createElement('div');
            container.className = 'toast-container';
            document.body.appendChild(container);
        }

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <span class="material-icons-round">${type === 'success' ? 'check_circle' : type === 'error' ? 'error' : 'info'}</span>
            <span>${message}</span>
        `;
        container.appendChild(toast);

        // Remove toast after 3 seconds
        setTimeout(() => {
            toast.classList.add('fade-out');
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    };

    // Character Counter Logic
    confessionTextarea.addEventListener('input', (e) => {
        charCounter.textContent = e.target.value.length;
    });

    // Relative Time Utility
    function timeAgo(date) {
        const seconds = Math.floor((new Date() - new Date(date)) / 1000);
        let interval = seconds / 31536000;
        if (interval > 1) return Math.floor(interval) + " years ago";
        interval = seconds / 2592000;
        if (interval > 1) return Math.floor(interval) + " months ago";
        interval = seconds / 86400;
        if (interval > 1) return Math.floor(interval) + " days ago";
        interval = seconds / 3600;
        if (interval > 1) return Math.floor(interval) + " hours ago";
        interval = seconds / 60;
        if (interval > 1) return Math.floor(interval) + " minutes ago";
        return Math.floor(seconds) + " seconds ago";
    }

    // Auth State
    let currentUser = null;

    // Check Auth Status
    fetch('/auth/current-user')
        .then(res => res.json())
        .then(user => {
            if (user) {
                currentUser = user;
                document.getElementById('login-btn').classList.add('hidden');
                document.getElementById('user-info').classList.remove('hidden');
                document.getElementById('user-name').textContent = `Hi, ${user.displayName.split(' ')[0]}`;
            }
        });

    // Load Confessions
    loadConfessions();

    function loadConfessions() {
        fetch('/confessions')
            .then(res => res.json())
            .then(data => {
                allConfessions = data; // Cache data
                renderConfessions(data);
            })
            .catch(err => console.error(err));
    }

    function renderConfessions(data) {
        confessionsFeed.innerHTML = '';
        if (data.length === 0) {
            confessionsFeed.innerHTML = '<p style="text-align:center; grid-column: 1/-1;">No data packets found.</p>';
            return;
        }
        data.forEach(confession => {
            const card = createConfessionCard(confession);
            confessionsFeed.appendChild(card);
        });
    }

    // Live Search Filter
    searchBar.addEventListener('input', (e) => {
        const term = e.target.value.toLowerCase().trim();
        if (!allConfessions) return;

        const filtered = allConfessions.filter(c => {
            const textMatch = c.text && c.text.toLowerCase().includes(term);
            const categoryMatch = c.category && c.category.toLowerCase().includes(term.replace(' ', '_'));
            return textMatch || categoryMatch;
        });
        renderConfessions(filtered);
    });

    function createConfessionCard(confession) {
        const div = document.createElement('div');
        div.className = 'confession-card';
        const formattedCategory = (confession.category || 'General').replace(/_/g, ' ');
        div.innerHTML = `
            <div class="card-header">
                <span class="category-tag">${formattedCategory}</span>
                <span class="confession-time">${timeAgo(confession.createdAt)}</span>
            </div>
            <div class="card-content">
                ${escapeHtml(confession.text)}
            </div>
            <div class="card-footer">
                <div class="reactions">
                    <button class="reaction-btn" onclick="react(event, '${confession._id}', 'like')">
                        <span class="material-icons-round">thumb_up</span> ${Array.isArray(confession.reactions.like) ? confession.reactions.like.length : (confession.reactions.like || 0)}
                    </button>
                    <button class="reaction-btn" onclick="react(event, '${confession._id}', 'love')">
                        <span class="material-icons-round">favorite</span> ${Array.isArray(confession.reactions.love) ? confession.reactions.love.length : (confession.reactions.love || 0)}
                    </button>
                    <button class="reaction-btn" onclick="react(event, '${confession._id}', 'laugh')">
                        <span class="material-icons-round">sentiment_very_satisfied</span> ${Array.isArray(confession.reactions.laugh) ? confession.reactions.laugh.length : (confession.reactions.laugh || 0)}
                    </button>
                </div>
                <div class="card-actions">
                    <button class="action-btn" onclick="openAuthModal('${confession._id}', 'edit', '${escapeHtml(confession.text.replace(/'/g, "\\'"))}')">
                        <span class="material-icons-round">edit</span>
                    </button>
                    <button class="action-btn" onclick="openAuthModal('${confession._id}', 'delete')">
                        <span class="material-icons-round">delete</span>
                    </button>
                </div>
            </div>
        `;
        return div;
    }

    // Reaction Logic
    window.react = (event, id, type) => {
        if (!currentUser) {
            showToast('Please sign in to react!', 'error');
            return;
        }

        // Find the specific button to add animation
        const btn = event.currentTarget;
        btn.classList.add('reaction-pop');
        setTimeout(() => btn.classList.remove('reaction-pop'), 300);

        fetch(`/confessions/${id}/react`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ type })
        })
            .then(res => {
                if (res.status === 401 || res.status === 403) {
                    showToast('Please sign in to react!', 'error');
                    return null;
                }
                return res.json();
            })
            .then(updatedConfession => {
                if (updatedConfession) {
                    loadConfessions(); // Refresh to show new counts.
                }
            })
            .catch(err => console.error('Reaction error:', err));
    };

    // Modal Logic
    postBtn.addEventListener('click', () => {
        if (!currentUser) {
            showToast('Please sign in with Google to post!', 'error');
            return;
        }
        postModal.classList.remove('hidden');
    });

    closeModal.addEventListener('click', () => postModal.classList.add('hidden'));

    confessionForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const text = document.getElementById('confession-text').value;
        const secretCode = document.getElementById('secret-code').value;
        const category = document.getElementById('confession-category').value;

        fetch('/confessions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text, secretCode, category })
        })
            .then(res => {
                if (res.ok) {
                    postModal.classList.add('hidden');
                    confessionForm.reset();
                    charCounter.textContent = '0';
                    showToast('Confession posted!', 'success');
                    loadConfessions();
                } else {
                    return res.json().then(data => showToast(data.error, 'error'));
                }
            })
            .catch(err => showToast('Network error: ' + err.message, 'error'));
    });

    // Edit/Delete Auth Modal Logic
    window.openAuthModal = (id, action, currentText = '') => {
        if (!currentUser) {
            showToast('Please sign in first!', 'error');
            return;
        }
        authModal.classList.remove('hidden');
        document.getElementById('auth-confession-id').value = id;
        document.getElementById('auth-action').value = action;
        document.getElementById('auth-modal-title').textContent = action === 'delete' ? 'Delete Confession' : 'Edit Confession';

        const editText = document.getElementById('auth-edit-text');
        if (action === 'edit') {
            editText.classList.remove('hidden');
            editText.value = currentText;
            editText.required = true;
        } else {
            editText.classList.add('hidden');
            editText.required = false;
        }
    };

    closeAuthModal.addEventListener('click', () => authModal.classList.add('hidden'));

    authForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const id = document.getElementById('auth-confession-id').value;
        const action = document.getElementById('auth-action').value;
        const secretCode = document.getElementById('auth-secret-code').value;
        const text = document.getElementById('auth-edit-text').value;

        const endpoint = action === 'delete' ? `/confessions/${id}` : `/confessions/${id}`;
        const method = action === 'delete' ? 'DELETE' : 'PUT';
        const body = action === 'delete' ? { secretCode } : { secretCode, text };

        fetch(endpoint, {
            method: method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        })
            .then(res => {
                if (res.ok) {
                    authModal.classList.add('hidden');
                    authForm.reset();
                    showToast('Action successful!', 'success');
                    loadConfessions();
                } else {
                    return res.json().then(data => showToast(data.error, 'error'));
                }
            });
    });

    function escapeHtml(text) {
        return text
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }
});
