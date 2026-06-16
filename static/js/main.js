document.addEventListener('DOMContentLoaded', () => {
    // State management
    let releaseUpdates = [];
    let filteredUpdates = [];
    
    // DOM Elements
    const refreshBtn = document.getElementById('refresh-btn');
    const searchInput = document.getElementById('search-input');
    const categoryFilter = document.getElementById('category-filter');
    const updatesGrid = document.getElementById('updates-grid');
    const errorBanner = document.getElementById('error-banner');
    const errorMessage = document.getElementById('error-message');
    const closeErrorBtn = document.getElementById('close-error');
    
    // Modal DOM Elements
    const tweetModal = document.getElementById('tweet-modal');
    const closeModalBtn = document.getElementById('close-modal');
    const cancelModalBtn = document.getElementById('cancel-modal');
    const tweetTextarea = document.getElementById('tweet-textarea');
    const charCount = document.getElementById('char-count');
    const postTweetBtn = document.getElementById('post-tweet-btn');
    
    // Fetch and load release notes
    async function loadReleaseNotes() {
        showLoading();
        hideError();
        
        try {
            const response = await fetch('/api/updates');
            const result = await response.json();
            
            if (result.status === 'success') {
                releaseUpdates = result.data;
                applyFilters();
            } else {
                showError(result.message || 'Failed to load release notes.');
                renderEmptyState();
            }
        } catch (error) {
            console.error('Error fetching release notes:', error);
            showError('A network error occurred. Please check your connection and try again.');
            renderEmptyState();
        } finally {
            hideLoading();
        }
    }
    
    // Apply search and category filters
    function applyFilters() {
        const query = searchInput.value.toLowerCase().trim();
        const selectedCategory = categoryFilter.value.toLowerCase();
        
        filteredUpdates = releaseUpdates.filter(update => {
            const matchesCategory = selectedCategory === 'all' || update.type.toLowerCase() === selectedCategory;
            
            const matchesSearch = !query || 
                update.type.toLowerCase().includes(query) || 
                update.date.toLowerCase().includes(query) || 
                update.text.toLowerCase().includes(query);
                
            return matchesCategory && matchesSearch;
        });
        
        renderUpdates();
    }
    
    // Render the updates cards
    function renderUpdates() {
        updatesGrid.innerHTML = '';
        
        if (filteredUpdates.length === 0) {
            renderEmptyState();
            return;
        }
        
        filteredUpdates.forEach(update => {
            const card = document.createElement('div');
            card.className = 'update-card';
            
            // Set custom CSS variables for accent border color based on update type
            const typeLower = update.type.toLowerCase();
            let accentColor = 'var(--primary)';
            if (typeLower === 'feature') accentColor = 'var(--color-feature)';
            else if (typeLower === 'issue') accentColor = 'var(--color-issue)';
            else if (typeLower === 'change') accentColor = 'var(--color-change)';
            else if (typeLower === 'breaking') accentColor = 'var(--color-breaking)';
            else if (typeLower === 'announcement') accentColor = 'var(--color-announcement)';
            
            card.style.setProperty('--card-accent', accentColor);
            
            card.innerHTML = `
                <div class="card-header">
                    <div class="card-meta">
                        <span class="card-date">${update.date}</span>
                        <span class="badge badge-${typeLower}">${update.type}</span>
                    </div>
                </div>
                <div class="card-body">
                    ${update.html}
                </div>
                <div class="card-actions">
                    <a href="${update.link}" target="_blank" class="source-link" rel="noopener noreferrer">
                        <span>Read in docs</span>
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                            <polyline points="15 3 21 3 21 9"></polyline>
                            <line x1="10" y1="14" x2="21" y2="3"></line>
                        </svg>
                    </a>
                    <button class="btn-tweet-action" data-id="${update.id}">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"></path>
                        </svg>
                        <span>Tweet Update</span>
                    </button>
                </div>
            `;
            
            updatesGrid.appendChild(card);
        });
        
        // Add event listeners to the new Tweet buttons
        document.querySelectorAll('.btn-tweet-action').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const updateId = btn.getAttribute('data-id');
                const update = releaseUpdates.find(u => u.id === updateId);
                if (update) {
                    openTweetModal(update);
                }
            });
        });
    }
    
    // Render shimmer loader skeletons
    function showLoading() {
        refreshBtn.classList.add('loading');
        refreshBtn.disabled = true;
        
        // Keep search and filters disabled while loading
        searchInput.disabled = true;
        categoryFilter.disabled = true;
        
        updatesGrid.innerHTML = '';
        for (let i = 0; i < 4; i++) {
            const skeleton = document.createElement('div');
            skeleton.className = 'update-card shimmer-card';
            updatesGrid.appendChild(skeleton);
        }
    }
    
    function hideLoading() {
        refreshBtn.classList.remove('loading');
        refreshBtn.disabled = false;
        searchInput.disabled = false;
        categoryFilter.disabled = false;
    }
    
    // Error Handling UI
    function showError(message) {
        errorMessage.textContent = message;
        errorBanner.style.display = 'flex';
    }
    
    function hideError() {
        errorBanner.style.display = 'none';
    }
    
    function renderEmptyState() {
        updatesGrid.innerHTML = `
            <div class="empty-state">
                <div class="empty-state-icon">📭</div>
                <h3>No release notes found</h3>
                <p>Try clearing filters or search to view more records.</p>
            </div>
        `;
    }
    
    // Modal Logic
    function openTweetModal(update) {
        tweetTextarea.value = update.tweet_draft;
        updateCharCount();
        tweetModal.classList.add('active');
        tweetTextarea.focus();
    }
    
    function closeTweetModal() {
        tweetModal.classList.remove('active');
    }
    
    function updateCharCount() {
        const textLength = tweetTextarea.value.length;
        charCount.textContent = `${textLength} / 280`;
        
        if (textLength > 280) {
            charCount.className = 'char-counter error';
            postTweetBtn.disabled = true;
        } else if (textLength > 250) {
            charCount.className = 'char-counter warning';
            postTweetBtn.disabled = false;
        } else {
            charCount.className = 'char-counter';
            postTweetBtn.disabled = false;
        }
    }
    
    // Tweet Redirection
    function handlePostTweet() {
        const text = tweetTextarea.value;
        const twitterUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}`;
        window.open(twitterUrl, '_blank', 'noopener,noreferrer');
        closeTweetModal();
    }
    
    // Event Listeners
    refreshBtn.addEventListener('click', loadReleaseNotes);
    searchInput.addEventListener('input', applyFilters);
    categoryFilter.addEventListener('change', applyFilters);
    
    closeErrorBtn.addEventListener('click', hideError);
    
    closeModalBtn.addEventListener('click', closeTweetModal);
    cancelModalBtn.addEventListener('click', closeTweetModal);
    tweetTextarea.addEventListener('input', updateCharCount);
    postTweetBtn.addEventListener('click', handlePostTweet);
    
    // Close modal when clicking outside the content area
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) {
            closeTweetModal();
        }
    });
    
    // Close modal on escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && tweetModal.classList.contains('active')) {
            closeTweetModal();
        }
    });
    
    // Initial Load
    loadReleaseNotes();
});
