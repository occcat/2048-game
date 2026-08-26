/**
 * 2048 纯规则逻辑（无 DOM），对齐 Gabriele Cirulli 原版：
 * - 4x4，开局两枚随机方块（90% 为 2，10% 为 4）
 * - 沿滑动方向推到尽头；相同数字碰撞合并一次
 * - 三个相同：只合并运动方向上最靠前的两枚
 * - 四个相同：两两合并
 * - 分数增加值为新合并块的数值
 * - 仅在棋盘确实变化后生成新方块
 * - 出现 2048 获胜，可选择继续
 * - 无空格且无相邻相同数字则失败
 */
var GameLogic = (function () {
    function cloneGrid(grid) {
        return grid.map(function (row) { return row.slice(); });
    }

    function emptyGrid(size) {
        var grid = [];
        for (var r = 0; r < size; r++) {
            grid[r] = [];
            for (var c = 0; c < size; c++) {
                grid[r][c] = 0;
            }
        }
        return grid;
    }

    function getLineCoords(size, direction, index) {
        var coords = [];
        for (var i = 0; i < size; i++) {
            if (direction === 'left') coords.push({ r: index, c: i });
            else if (direction === 'right') coords.push({ r: index, c: size - 1 - i });
            else if (direction === 'up') coords.push({ r: i, c: index });
            else if (direction === 'down') coords.push({ r: size - 1 - i, c: index });
        }
        return coords;
    }

    /**
     * 将一行（已按滑动方向排列）压缩并合并。
     * 每个数字每回合最多合并一次。
     */
    function processLine(line) {
        var compact = [];
        for (var i = 0; i < line.length; i++) {
            if (line[i] !== 0) compact.push(line[i]);
        }

        var values = [];
        var merged = [];
        var scoreDelta = 0;

        for (var j = 0; j < compact.length; j++) {
            if (j + 1 < compact.length && compact[j] === compact[j + 1]) {
                var mergedValue = compact[j] * 2;
                values.push(mergedValue);
                merged.push(true);
                scoreDelta += mergedValue;
                j++;
            } else {
                values.push(compact[j]);
                merged.push(false);
            }
        }

        while (values.length < line.length) {
            values.push(0);
            merged.push(false);
        }

        return { values: values, merged: merged, scoreDelta: scoreDelta };
    }

    function slideGrid(grid, direction) {
        var size = grid.length;
        var next = cloneGrid(grid);
        var mergedCells = [];
        var scoreDelta = 0;
        var moved = false;

        for (var index = 0; index < size; index++) {
            var coords = getLineCoords(size, direction, index);
            var line = coords.map(function (pos) { return next[pos.r][pos.c]; });
            var result = processLine(line);
            scoreDelta += result.scoreDelta;
            coords.forEach(function (pos, i) {
                if (next[pos.r][pos.c] !== result.values[i]) {
                    moved = true;
                }
                next[pos.r][pos.c] = result.values[i];
                if (result.merged[i]) {
                    mergedCells.push({ r: pos.r, c: pos.c, value: result.values[i] });
                }
            });
        }

        return {
            grid: next,
            moved: moved,
            scoreDelta: scoreDelta,
            mergedCells: mergedCells
        };
    }

    function findEmptyCells(grid) {
        var empty = [];
        for (var r = 0; r < grid.length; r++) {
            for (var c = 0; c < grid[r].length; c++) {
                if (grid[r][c] === 0) empty.push({ r: r, c: c });
            }
        }
        return empty;
    }

    function addRandomTile(grid, randomFn) {
        var rng = randomFn || Math.random;
        var empty = findEmptyCells(grid);
        if (empty.length === 0) {
            return { grid: cloneGrid(grid), newTile: null };
        }
        var pick = empty[Math.floor(rng() * empty.length)];
        var value = rng() < 0.9 ? 2 : 4;
        var next = cloneGrid(grid);
        next[pick.r][pick.c] = value;
        return {
            grid: next,
            newTile: { r: pick.r, c: pick.c, value: value }
        };
    }

    function has2048(grid) {
        for (var r = 0; r < grid.length; r++) {
            for (var c = 0; c < grid[r].length; c++) {
                if (grid[r][c] === 2048) return true;
            }
        }
        return false;
    }

    function isGameOver(grid) {
        var size = grid.length;
        if (findEmptyCells(grid).length > 0) return false;

        for (var r = 0; r < size; r++) {
            for (var c = 0; c < size; c++) {
                var current = grid[r][c];
                if (c < size - 1 && current === grid[r][c + 1]) return false;
                if (r < size - 1 && current === grid[r + 1][c]) return false;
            }
        }
        return true;
    }

    function gridsEqual(a, b) {
        if (a.length !== b.length) return false;
        for (var r = 0; r < a.length; r++) {
            if (a[r].length !== b[r].length) return false;
            for (var c = 0; c < a[r].length; c++) {
                if (a[r][c] !== b[r][c]) return false;
            }
        }
        return true;
    }

    function isTerminated(state) {
        return Boolean(state.over || (state.won && !state.keepPlaying));
    }

    return {
        cloneGrid: cloneGrid,
        emptyGrid: emptyGrid,
        getLineCoords: getLineCoords,
        processLine: processLine,
        slideGrid: slideGrid,
        findEmptyCells: findEmptyCells,
        addRandomTile: addRandomTile,
        has2048: has2048,
        isGameOver: isGameOver,
        gridsEqual: gridsEqual,
        isTerminated: isTerminated
    };
})();

if (typeof module !== 'undefined' && module.exports) {
    module.exports = GameLogic;
}
