class Game2048 {
    constructor() {
        this.size = 4;
        this.grid = GameLogic.emptyGrid(this.size);
        this.score = 0;
        this.bestScore = this.readBestScore();
        this.won = false;
        this.keepPlaying = false;
        this.over = false;
        this.isProcessing = false;
        this.gameId = 0;
        this.newTiles = [];
        this.mergedCells = [];

        this.overlay = document.getElementById('overlay');
        this.message = document.getElementById('message');
        this.scoreEl = document.getElementById('score');
        this.bestScoreEl = document.getElementById('best-score');
        this.keepGoingBtn = document.getElementById('keep-going');
        this.tryAgainBtn = document.getElementById('try-again');
        this.newGameBtn = document.getElementById('new-game');

        this.init();
        this.bindEvents();
    }

    readBestScore() {
        try {
            const raw = localStorage.getItem('best2048');
            const value = parseInt(raw, 10);
            return Number.isFinite(value) ? value : 0;
        } catch (err) {
            return 0;
        }
    }

    writeBestScore(value) {
        try {
            localStorage.setItem('best2048', String(value));
        } catch (err) {
            // 隐私模式等无法写入时忽略
        }
    }

    init() {
        this.grid = GameLogic.emptyGrid(this.size);
        this.score = 0;
        this.won = false;
        this.keepPlaying = false;
        this.over = false;
        this.isProcessing = false;
        this.gameId += 1;
        this.newTiles = [];
        this.mergedCells = [];

        this.updateScore();
        this.bestScoreEl.textContent = this.bestScore;
        this.hideOverlay();

        const gridEl = document.getElementById('grid');
        gridEl.innerHTML = '';

        for (let i = 0; i < this.size * this.size; i++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.id = `cell-${i}`;
            gridEl.appendChild(cell);
        }

        const first = GameLogic.addRandomTile(this.grid);
        this.grid = first.grid;
        const second = GameLogic.addRandomTile(this.grid);
        this.grid = second.grid;
        this.newTiles = [first.newTile, second.newTile].filter(Boolean);

        this.render();
    }

    isTerminated() {
        return GameLogic.isTerminated({
            won: this.won,
            keepPlaying: this.keepPlaying,
            over: this.over
        });
    }

    render() {
        for (let i = 0; i < this.size * this.size; i++) {
            const cell = document.getElementById(`cell-${i}`);
            if (cell) cell.innerHTML = '';
        }

        for (let r = 0; r < this.size; r++) {
            for (let c = 0; c < this.size; c++) {
                const value = this.grid[r][c];
                if (value <= 0) continue;

                const cell = document.getElementById(`cell-${r * this.size + c}`);
                if (!cell) continue;

                const tile = document.createElement('div');
                const isNew = this.newTiles.some((tileInfo) => tileInfo.r === r && tileInfo.c === c);
                const isMerged = this.mergedCells.some((tileInfo) => tileInfo.r === r && tileInfo.c === c);
                const valueClass = value > 2048 ? 'super' : String(value);
                tile.className = `tile tile-${valueClass}${isNew ? ' new' : ''}${isMerged ? ' merged' : ''}`;
                tile.textContent = value;
                cell.appendChild(tile);
            }
        }

        this.newTiles = [];
        this.mergedCells = [];
    }

    updateScore() {
        this.scoreEl.textContent = this.score;
        if (this.score > this.bestScore) {
            this.bestScore = this.score;
            this.bestScoreEl.textContent = this.bestScore;
            this.writeBestScore(this.bestScore);
        }
    }

    hideOverlay() {
        this.overlay.classList.remove('show');
        this.keepGoingBtn.hidden = true;
    }

    showOverlay(message, canContinue) {
        this.message.textContent = message;
        this.keepGoingBtn.hidden = !canContinue;
        this.overlay.classList.add('show');
    }

    continuePlaying() {
        this.keepPlaying = true;
        this.hideOverlay();
    }

    slide(direction) {
        if (this.isProcessing || this.isTerminated()) return;
        this.isProcessing = true;

        const result = GameLogic.slideGrid(this.grid, direction);

        if (result.moved) {
            this.grid = result.grid;
            this.score += result.scoreDelta;
            this.mergedCells = result.mergedCells;
            this.updateScore();

            const spawned = GameLogic.addRandomTile(this.grid);
            this.grid = spawned.grid;
            this.newTiles = spawned.newTile ? [spawned.newTile] : [];
            this.render();

            const justWon = GameLogic.has2048(this.grid) && !this.won;
            if (justWon) {
                this.won = true;
            }
            this.over = GameLogic.isGameOver(this.grid);

            if (justWon) {
                const gameId = this.gameId;
                setTimeout(() => {
                    if (this.gameId !== gameId || !this.won || this.keepPlaying) return;
                    this.showOverlay('你赢了! 🎉', !this.over);
                }, 300);
            } else if (this.over) {
                this.showOverlay('游戏结束!', false);
            }
        }

        setTimeout(() => {
            this.isProcessing = false;
        }, 150);
    }

    bindEvents() {
        const keyMap = {
            ArrowUp: 'up',
            ArrowDown: 'down',
            ArrowLeft: 'left',
            ArrowRight: 'right',
            w: 'up',
            W: 'up',
            s: 'down',
            S: 'down',
            a: 'left',
            A: 'left',
            d: 'right',
            D: 'right'
        };

        document.addEventListener('keydown', (e) => {
            const direction = keyMap[e.key];
            if (!direction) return;
            e.preventDefault();
            this.slide(direction);
        });

        let startX;
        let startY;
        const gameContainer = document.querySelector('.game-container');

        gameContainer.addEventListener('touchstart', (e) => {
            startX = e.touches[0].clientX;
            startY = e.touches[0].clientY;
        }, { passive: true });

        gameContainer.addEventListener('touchmove', (e) => {
            e.preventDefault();
        }, { passive: false });

        gameContainer.addEventListener('touchend', (e) => {
            e.preventDefault();
            if (startX === undefined || startY === undefined) return;

            const endX = e.changedTouches[0].clientX;
            const endY = e.changedTouches[0].clientY;
            const diffX = endX - startX;
            const diffY = endY - startY;
            const minSwipe = 50;

            if (Math.abs(diffX) > Math.abs(diffY)) {
                if (Math.abs(diffX) > minSwipe) {
                    this.slide(diffX > 0 ? 'right' : 'left');
                }
            } else if (Math.abs(diffY) > minSwipe) {
                this.slide(diffY > 0 ? 'down' : 'up');
            }

            startX = undefined;
            startY = undefined;
        }, { passive: false });

        this.newGameBtn.addEventListener('click', () => this.init());
        this.tryAgainBtn.addEventListener('click', () => this.init());
        this.keepGoingBtn.addEventListener('click', () => this.continuePlaying());
    }
}

window.game = new Game2048();
