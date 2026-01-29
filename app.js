// VocabMaster Pro - Complete App Logic
const STORAGE_KEY = 'vocabmaster_pro_data';
const DAILY_KEY = 'vocabmaster_daily_words';

class VocabApp {
    constructor() {
        this.vocabulary = [];
        this.userData = this.loadUserData();
        this.currentFlashcardIndex = 0;
        this.flashcardQueue = [];
        this.deferredPrompt = null;
        this.currentCategory = 'all';
        this.currentRevisionFilter = 'all';
        
        this.init();
    }

    init() {
        if (typeof window.VOCABULARY !== 'undefined') {
            this.vocabulary = window.VOCABULARY;
            this.initializeApp();
        } else {
            setTimeout(() => this.init(), 100);
        }
    }

    initializeApp() {
        this.setupEventListeners();
        this.checkDailyReset();
        this.renderStats();
        this.renderCategoryTabs();
        this.renderDailyWords();
        this.renderAllWords();
        this.setupPWA();
        this.updateDate();
    }

    loadUserData() {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
            const data = JSON.parse(saved);
            return {
                completed: new Set(data.completed || []),
                ratings: data.ratings || {},
                dailyCompleted: new Set(data.dailyCompleted || []),
                lastVisit: data.lastVisit || new Date().toDateString()
            };
        }
        return {
            completed: new Set(),
            ratings: {},
            dailyCompleted: new Set(),
            lastVisit: new Date().toDateString()
        };
    }

    saveUserData() {
        const data = {
            completed: Array.from(this.userData.completed),
            ratings: this.userData.ratings,
            dailyCompleted: Array.from(this.userData.dailyCompleted),
            lastVisit: this.userData.lastVisit
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    }

    checkDailyReset() {
        const today = new Date().toDateString();
        
        if (this.userData.lastVisit !== today) {
            this.userData.dailyCompleted = new Set();
            this.userData.lastVisit = today;
            this.saveUserData();
            this.generateDailyWords();
        } else {
            const dailyData = localStorage.getItem(DAILY_KEY);
            if (!dailyData) {
                this.generateDailyWords();
            }
        }
    }

    generateDailyWords() {
        const shuffled = [...this.vocabulary].sort(() => Math.random() - 0.5);
        const dailyWords = shuffled.slice(0, 10).map(w => w.word);
        localStorage.setItem(DAILY_KEY, JSON.stringify(dailyWords));
    }

    getDailyWords() {
        const dailyData = localStorage.getItem(DAILY_KEY);
        if (!dailyData) {
            this.generateDailyWords();
            return this.getDailyWords();
        }
        return JSON.parse(dailyData);
    }

    setupEventListeners() {
        // Tab switching
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
                document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
                
                e.target.classList.add('active');
                const viewId = e.target.dataset.view + 'View';
                document.getElementById(viewId).classList.add('active');
                
                if (e.target.dataset.view === 'flashcard') {
                    this.initFlashcards();
                } else if (e.target.dataset.view === 'revision') {
                    this.renderRevisionWords();
                }
            });
        });

        // Search functionality
        document.getElementById('searchAll').addEventListener('input', (e) => {
            this.renderAllWords(e.target.value);
        });

        document.getElementById('searchFlashcard').addEventListener('input', (e) => {
            this.searchFlashcards(e.target.value);
        });

        // Flashcard controls
        document.getElementById('flashcard').addEventListener('click', () => {
            document.getElementById('flashcard').classList.toggle('flipped');
        });

        document.getElementById('prevCard').addEventListener('click', () => {
            this.previousFlashcard();
        });

        document.getElementById('nextCard').addEventListener('click', () => {
            this.nextFlashcard();
        });

        document.getElementById('shuffleCards').addEventListener('click', () => {
            this.shuffleFlashcards();
        });

        // Random word
        document.getElementById('randomWord').addEventListener('click', () => {
            this.showRandomWord();
        });
    }

    updateDate() {
        const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
        document.getElementById('todayDate').textContent = new Date().toLocaleDateString('en-US', options);
    }

    getCategories() {
        const categories = new Set();
        this.vocabulary.forEach(word => categories.add(word.category));
        return Array.from(categories).sort();
    }

    renderCategoryTabs() {
        const categories = this.getCategories();
        
        // All Words category tabs
        const categoryTabsHTML = `
            <button class="category-btn active" data-category="all">All Categories</button>
            ${categories.map(cat => `
                <button class="category-btn" data-category="${cat}">${cat}</button>
            `).join('')}
        `;
        
        document.getElementById('categoryTabs').innerHTML = categoryTabsHTML;
        document.getElementById('flashcardCategoryTabs').innerHTML = categoryTabsHTML;
        
        // Add event listeners for All Words tabs
        document.querySelectorAll('#categoryTabs .category-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('#categoryTabs .category-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.currentCategory = e.target.dataset.category;
                this.renderAllWords();
            });
        });
        
        // Add event listeners for Flashcard tabs
        document.querySelectorAll('#flashcardCategoryTabs .category-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('#flashcardCategoryTabs .category-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                const category = e.target.dataset.category;
                if (category === 'all') {
                    this.flashcardQueue = [...this.vocabulary];
                } else {
                    this.flashcardQueue = this.vocabulary.filter(w => w.category === category);
                }
                this.currentFlashcardIndex = 0;
                this.showFlashcard(0);
            });
        });
        
        // Revision filter buttons
        document.querySelectorAll('.filter-star-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-star-btn').forEach(b => b.classList.remove('active'));
                e.target.classList.add('active');
                this.currentRevisionFilter = e.target.dataset.filter;
                this.renderRevisionWords();
            });
        });
    }

    renderStats() {
        document.getElementById('totalWords').textContent = this.vocabulary.length;
        document.getElementById('completedWords').textContent = this.userData.completed.size;
        
        const dailyCompleted = this.userData.dailyCompleted.size;
        document.getElementById('todayProgress').textContent = `${dailyCompleted}/10`;
        
        // Calculate average rating
        const ratings = Object.values(this.userData.ratings);
        const avg = ratings.length > 0 
            ? (ratings.reduce((a, b) => a + b, 0) / ratings.length).toFixed(1)
            : '0.0';
        document.getElementById('avgRating').textContent = avg;
        
        // Update progress bars
        const overallProgress = (this.userData.completed.size / this.vocabulary.length) * 100;
        document.getElementById('progressPercent').textContent = Math.round(overallProgress) + '%';
        document.getElementById('progressFill').style.width = overallProgress + '%';
        
        const dailyProgress = (dailyCompleted / 10) * 100;
        document.getElementById('dailyPercent').textContent = Math.round(dailyProgress) + '%';
        if (document.getElementById('dailyProgressBar')) {
            document.getElementById('dailyProgressBar').style.width = dailyProgress + '%';
        }
    }

    renderDailyWords() {
        const dailyWords = this.getDailyWords();
        const dailyGrid = document.getElementById('dailyGrid');
        
        const wordsData = dailyWords.map(wordText => 
            this.vocabulary.find(w => w.word === wordText)
        ).filter(w => w);
        
        dailyGrid.innerHTML = wordsData.map(word => {
            const isCompleted = this.userData.dailyCompleted.has(word.word);
            const rating = this.userData.ratings[word.word] || 0;
            
            return `
                <div class="word-card">
                    <div class="word-header">
                        <div class="word-title">${word.word}</div>
                        <div class="word-checkbox ${isCompleted ? 'checked' : ''}" 
                             data-word="${word.word}" 
                             data-type="daily"></div>
                    </div>
                    <div class="word-category">${word.category}</div>
                    <div class="word-meaning">${word.meaning}</div>
                    <div class="star-rating" data-word="${word.word}">
                        ${[1, 2, 3, 4, 5].map(star => `
                            <span class="star ${star <= rating ? 'filled' : ''}" 
                                  data-rating="${star}">★</span>
                        `).join('')}
                    </div>
                </div>
            `;
        }).join('');
        
        this.attachWordCardListeners();
    }

    renderAllWords(searchQuery = '') {
        const wordGrid = document.getElementById('wordGrid');
        
        let filtered = this.vocabulary;
        
        // Filter by category
        if (this.currentCategory !== 'all') {
            filtered = filtered.filter(w => w.category === this.currentCategory);
        }
        
        // Filter by search
        if (searchQuery) {
            filtered = filtered.filter(word => 
                word.word.toLowerCase().includes(searchQuery.toLowerCase()) ||
                word.meaning.toLowerCase().includes(searchQuery.toLowerCase())
            );
        }
        
        wordGrid.innerHTML = filtered.map(word => {
            const isCompleted = this.userData.completed.has(word.word);
            const rating = this.userData.ratings[word.word] || 0;
            
            return `
                <div class="word-card">
                    <div class="word-header">
                        <div class="word-title">${word.word}</div>
                        <div class="word-checkbox ${isCompleted ? 'checked' : ''}" 
                             data-word="${word.word}" 
                             data-type="all"></div>
                    </div>
                    <div class="word-category">${word.category}</div>
                    <div class="word-meaning">${word.meaning}</div>
                    <div class="star-rating" data-word="${word.word}">
                        ${[1, 2, 3, 4, 5].map(star => `
                            <span class="star ${star <= rating ? 'filled' : ''}" 
                                  data-rating="${star}">★</span>
                        `).join('')}
                    </div>
                </div>
            `;
        }).join('');
        
        this.attachWordCardListeners();
    }

    renderRevisionWords() {
        const revisionGrid = document.getElementById('revisionGrid');
        
        let filtered = [...this.vocabulary];
        
        // Filter by rating
        if (this.currentRevisionFilter !== 'all') {
            const targetRating = parseInt(this.currentRevisionFilter);
            if (targetRating === 0) {
                filtered = filtered.filter(word => !this.userData.ratings[word.word]);
            } else {
                filtered = filtered.filter(word => this.userData.ratings[word.word] === targetRating);
            }
        }
        
        if (filtered.length === 0) {
            revisionGrid.innerHTML = `
                <div class="empty-state">
                    <div class="empty-state-icon">📚</div>
                    <p>No words match this filter.</p>
                    <p style="margin-top: 10px; font-size: 0.9em;">Try selecting a different rating filter.</p>
                </div>
            `;
            return;
        }
        
        revisionGrid.innerHTML = filtered.map(word => {
            const isCompleted = this.userData.completed.has(word.word);
            const rating = this.userData.ratings[word.word] || 0;
            
            return `
                <div class="word-card">
                    <div class="word-header">
                        <div class="word-title">${word.word}</div>
                        <div class="word-checkbox ${isCompleted ? 'checked' : ''}" 
                             data-word="${word.word}" 
                             data-type="revision"></div>
                    </div>
                    <div class="word-category">${word.category}</div>
                    <div class="word-meaning">${word.meaning}</div>
                    <div class="star-rating" data-word="${word.word}">
                        ${[1, 2, 3, 4, 5].map(star => `
                            <span class="star ${star <= rating ? 'filled' : ''}" 
                                  data-rating="${star}">★</span>
                        `).join('')}
                    </div>
                </div>
            `;
        }).join('');
        
        this.attachWordCardListeners();
    }

    attachWordCardListeners() {
        // Checkbox listeners
        document.querySelectorAll('.word-checkbox').forEach(checkbox => {
            checkbox.addEventListener('click', (e) => {
                e.stopPropagation();
                const word = e.target.dataset.word;
                const type = e.target.dataset.type;
                this.toggleCompletion(word, type);
            });
        });
        
        // Star rating listeners
        document.querySelectorAll('.star-rating').forEach(ratingDiv => {
            const word = ratingDiv.dataset.word;
            ratingDiv.querySelectorAll('.star').forEach(star => {
                star.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const rating = parseInt(e.target.dataset.rating);
                    this.setRating(word, rating);
                });
            });
        });
        
        // Word card click to flashcard
        document.querySelectorAll('.word-card').forEach(card => {
            card.addEventListener('click', (e) => {
                if (!e.target.classList.contains('star') && 
                    !e.target.classList.contains('word-checkbox')) {
                    const wordTitle = card.querySelector('.word-title').textContent;
                    this.addToFlashcardQueue(wordTitle);
                }
            });
        });
    }

    toggleCompletion(word, type) {
        if (this.userData.completed.has(word)) {
            this.userData.completed.delete(word);
        } else {
            this.userData.completed.add(word);
        }
        
        // Also update daily completion if this is from daily view
        if (type === 'daily') {
            if (this.userData.dailyCompleted.has(word)) {
                this.userData.dailyCompleted.delete(word);
            } else {
                this.userData.dailyCompleted.add(word);
                
                // Check if all 10 daily words are completed
                if (this.userData.dailyCompleted.size === 10) {
                    this.showToast('🎉 Daily goal complete! Great job!');
                }
            }
        }
        
        this.saveUserData();
        this.renderStats();
        
        // Re-render current view
        if (type === 'daily') {
            this.renderDailyWords();
        } else if (type === 'all') {
            this.renderAllWords();
        } else if (type === 'revision') {
            this.renderRevisionWords();
        }
    }

    setRating(word, rating) {
        // If clicking the same rating, set to 0 (unrate)
        if (this.userData.ratings[word] === rating) {
            this.userData.ratings[word] = 0;
        } else {
            this.userData.ratings[word] = rating;
        }
        
        this.saveUserData();
        this.renderStats();
        
        // Re-render current view
        const activeView = document.querySelector('.view.active');
        if (activeView.id === 'dailyView') {
            this.renderDailyWords();
        } else if (activeView.id === 'allView') {
            this.renderAllWords();
        } else if (activeView.id === 'revisionView') {
            this.renderRevisionWords();
        }
    }

    initFlashcards() {
        if (this.flashcardQueue.length === 0) {
            this.flashcardQueue = [...this.vocabulary];
        }
        this.showFlashcard(0);
    }

    searchFlashcards(query) {
        if (!query) {
            this.flashcardQueue = [...this.vocabulary];
        } else {
            this.flashcardQueue = this.vocabulary.filter(word =>
                word.word.toLowerCase().includes(query.toLowerCase()) ||
                word.meaning.toLowerCase().includes(query.toLowerCase())
            );
        }
        this.currentFlashcardIndex = 0;
        this.showFlashcard(0);
    }

    addToFlashcardQueue(word) {
        const wordData = this.vocabulary.find(w => w.word === word);
        if (wordData) {
            this.flashcardQueue = [wordData];
            this.currentFlashcardIndex = 0;
            
            // Switch to flashcard view
            document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
            document.querySelector('[data-view="flashcard"]').classList.add('active');
            document.getElementById('flashcardView').classList.add('active');
            
            this.showFlashcard(0);
        }
    }

    showFlashcard(index) {
        if (this.flashcardQueue.length === 0) {
            document.getElementById('flashcardWord').textContent = 'No words found';
            document.getElementById('flashcardMeaning').textContent = 'Try searching for something else';
            return;
        }
        
        this.currentFlashcardIndex = ((index % this.flashcardQueue.length) + this.flashcardQueue.length) % this.flashcardQueue.length;
        const word = this.flashcardQueue[this.currentFlashcardIndex];
        
        document.getElementById('flashcardWord').textContent = word.word;
        document.getElementById('flashcardMeaning').textContent = word.meaning;
        document.getElementById('flashcardCategoryFront').textContent = word.category;
        document.getElementById('flashcardCategoryBack').textContent = word.category;
        document.getElementById('flashcard').classList.remove('flipped');
    }

    previousFlashcard() {
        this.showFlashcard(this.currentFlashcardIndex - 1);
    }

    nextFlashcard() {
        this.showFlashcard(this.currentFlashcardIndex + 1);
    }

    shuffleFlashcards() {
        this.flashcardQueue = [...this.flashcardQueue].sort(() => Math.random() - 0.5);
        this.showFlashcard(0);
        this.showToast('🔀 Flashcards shuffled!');
    }

    showRandomWord() {
        const randomWord = this.vocabulary[Math.floor(Math.random() * this.vocabulary.length)];
        this.flashcardQueue = [randomWord];
        this.currentFlashcardIndex = 0;
        
        document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
        document.querySelector('[data-view="flashcard"]').classList.add('active');
        document.getElementById('flashcardView').classList.add('active');
        
        this.showFlashcard(0);
    }

    showToast(message) {
        const toast = document.getElementById('toast');
        toast.textContent = message;
        toast.classList.add('show');
        
        setTimeout(() => {
            toast.classList.remove('show');
        }, 3000);
    }

    setupPWA() {
        // Register service worker
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.register('sw.js').then(registration => {
                console.log('ServiceWorker registered:', registration.scope);
            }).catch(err => {
                console.log('ServiceWorker registration failed:', err);
            });
        }

        // Install prompt
        window.addEventListener('beforeinstallprompt', (e) => {
            e.preventDefault();
            this.deferredPrompt = e;
            document.getElementById('installBanner').classList.add('show');
        });

        document.getElementById('installBtn').addEventListener('click', async () => {
            if (this.deferredPrompt) {
                this.deferredPrompt.prompt();
                const { outcome } = await this.deferredPrompt.userChoice;
                this.deferredPrompt = null;
                document.getElementById('installBanner').classList.remove('show');
            }
        });

        document.getElementById('dismissBtn').addEventListener('click', () => {
            document.getElementById('installBanner').classList.remove('show');
        });

        window.addEventListener('appinstalled', () => {
            console.log('PWA installed successfully');
            this.deferredPrompt = null;
        });
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.vocabApp = new VocabApp();
});
