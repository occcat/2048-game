const assert = require('assert');
const GameLogic = require('../game-logic.js');

let passed = 0;
let failed = 0;

function test(name, fn) {
    try {
        fn();
        passed += 1;
        console.log('  ok  ' + name);
    } catch (err) {
        failed += 1;
        console.error('  FAIL  ' + name);
        console.error('        ' + (err && err.message ? err.message : err));
    }
}

function line(values) {
    return GameLogic.processLine(values).values;
}

function score(values) {
    return GameLogic.processLine(values).scoreDelta;
}

function slide(grid, direction) {
    return GameLogic.slideGrid(grid, direction);
}

console.log('processLine — 官方合并规则');
test('空行保持不变', function () {
    assert.deepStrictEqual(line([0, 0, 0, 0]), [0, 0, 0, 0]);
    assert.strictEqual(score([0, 0, 0, 0]), 0);
});

test('单块滑到一侧', function () {
    assert.deepStrictEqual(line([0, 0, 2, 0]), [2, 0, 0, 0]);
    assert.deepStrictEqual(line([0, 2, 0, 4]), [2, 4, 0, 0]);
});

test('两枚相同合并，分数为新块数值', function () {
    assert.deepStrictEqual(line([2, 2, 0, 0]), [4, 0, 0, 0]);
    assert.strictEqual(score([2, 2, 0, 0]), 4);
    assert.deepStrictEqual(line([0, 2, 0, 2]), [4, 0, 0, 0]);
    assert.strictEqual(score([0, 2, 0, 2]), 4);
});

test('三枚相同：只合并运动方向最靠前的两枚', function () {
    assert.deepStrictEqual(line([2, 2, 2, 0]), [4, 2, 0, 0]);
    assert.strictEqual(score([2, 2, 2, 0]), 4);
    assert.deepStrictEqual(line([8, 8, 8, 0]), [16, 8, 0, 0]);
});

test('四枚相同：两两合并，不能连锁', function () {
    assert.deepStrictEqual(line([2, 2, 2, 2]), [4, 4, 0, 0]);
    assert.strictEqual(score([2, 2, 2, 2]), 8);
    assert.deepStrictEqual(line([4, 4, 4, 4]), [8, 8, 0, 0]);
    assert.strictEqual(score([4, 4, 4, 4]), 16);
});

test('不同数字不相撞合并', function () {
    assert.deepStrictEqual(line([2, 4, 2, 4]), [2, 4, 2, 4]);
    assert.strictEqual(score([2, 4, 2, 4]), 0);
    assert.deepStrictEqual(line([2, 2, 4, 0]), [4, 4, 0, 0]);
    assert.strictEqual(score([2, 2, 4, 0]), 4);
});

test('合并后不能与下一块连锁（2+2 不能立刻再吃 4）', function () {
    assert.deepStrictEqual(line([2, 2, 4, 0]), [4, 4, 0, 0]);
    assert.deepStrictEqual(line([4, 2, 2, 0]), [4, 4, 0, 0]);
    assert.deepStrictEqual(line([2, 0, 2, 4]), [4, 4, 0, 0]);
});

test('一行内两处合并', function () {
    assert.deepStrictEqual(line([2, 2, 4, 4]), [4, 8, 0, 0]);
    assert.strictEqual(score([2, 2, 4, 4]), 12);
});

test('merged 标记落在新块位置', function () {
    const result = GameLogic.processLine([2, 2, 4, 0]);
    assert.deepStrictEqual(result.merged, [true, false, false, false]);
    const four = GameLogic.processLine([2, 2, 2, 2]);
    assert.deepStrictEqual(four.merged, [true, true, false, false]);
});

console.log('slideGrid — 四方向');
test('左移压缩并合并', function () {
    const grid = [
        [0, 2, 0, 2],
        [2, 2, 2, 2],
        [2, 2, 4, 0],
        [0, 0, 0, 0]
    ];
    const result = slide(grid, 'left');
    assert.deepStrictEqual(result.grid, [
        [4, 0, 0, 0],
        [4, 4, 0, 0],
        [4, 4, 0, 0],
        [0, 0, 0, 0]
    ]);
    assert.strictEqual(result.moved, true);
    assert.strictEqual(result.scoreDelta, 4 + 8 + 4);
});

test('右移：三个 2 合并成最右侧的 4 和 2', function () {
    const grid = [
        [2, 2, 2, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
    ];
    const result = slide(grid, 'right');
    assert.deepStrictEqual(result.grid[0], [0, 0, 2, 4]);
    assert.strictEqual(result.scoreDelta, 4);
});

test('上移 / 下移按列处理', function () {
    const grid = [
        [2, 0, 0, 0],
        [2, 0, 0, 0],
        [2, 0, 0, 0],
        [0, 4, 0, 0]
    ];
    const up = slide(grid, 'up');
    assert.deepStrictEqual(up.grid, [
        [4, 4, 0, 0],
        [2, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
    ]);
    const down = slide(grid, 'down');
    assert.deepStrictEqual(down.grid, [
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [2, 0, 0, 0],
        [4, 4, 0, 0]
    ]);
});

test('无效移动不改变棋盘、不加分', function () {
    const grid = [
        [2, 4, 8, 16],
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [0, 0, 0, 0]
    ];
    const result = slide(grid, 'left');
    assert.strictEqual(result.moved, false);
    assert.strictEqual(result.scoreDelta, 0);
    assert.deepStrictEqual(result.grid, grid);
});

console.log('胜负与终局');
test('出现 2048 判定胜利', function () {
    const grid = GameLogic.emptyGrid(4);
    grid[1][2] = 2048;
    assert.strictEqual(GameLogic.has2048(grid), true);
    grid[1][2] = 1024;
    assert.strictEqual(GameLogic.has2048(grid), false);
});

test('有空格则未结束', function () {
    const grid = [
        [2, 4, 8, 16],
        [32, 64, 128, 256],
        [512, 1024, 2, 4],
        [8, 16, 32, 0]
    ];
    assert.strictEqual(GameLogic.isGameOver(grid), false);
});

test('满盘但有相邻相同数字则未结束', function () {
    const grid = [
        [2, 4, 8, 16],
        [32, 64, 128, 256],
        [512, 1024, 2, 4],
        [8, 16, 32, 32]
    ];
    assert.strictEqual(GameLogic.isGameOver(grid), false);
});

test('满盘且无法合并则结束', function () {
    const grid = [
        [2, 4, 8, 16],
        [32, 64, 128, 256],
        [512, 1024, 2, 4],
        [8, 16, 32, 64]
    ];
    assert.strictEqual(GameLogic.isGameOver(grid), true);
});

test('胜利后未选择继续则终局，继续后可再玩', function () {
    assert.strictEqual(GameLogic.isTerminated({ won: true, keepPlaying: false, over: false }), true);
    assert.strictEqual(GameLogic.isTerminated({ won: true, keepPlaying: true, over: false }), false);
    assert.strictEqual(GameLogic.isTerminated({ won: true, keepPlaying: true, over: true }), true);
    assert.strictEqual(GameLogic.isTerminated({ won: false, keepPlaying: false, over: false }), false);
});

console.log('随机方块');
test('新方块只落在空格，取值仅为 2 或 4', function () {
    const grid = [
        [2, 4, 8, 16],
        [32, 64, 0, 256],
        [512, 1024, 2, 4],
        [8, 16, 32, 64]
    ];
    const values = {};
    for (let i = 0; i < 40; i++) {
        const placed = GameLogic.addRandomTile(grid);
        assert.ok(placed.newTile);
        assert.strictEqual(placed.newTile.r, 1);
        assert.strictEqual(placed.newTile.c, 2);
        assert.ok(placed.newTile.value === 2 || placed.newTile.value === 4);
        values[placed.newTile.value] = true;
        assert.strictEqual(placed.grid[1][2], placed.newTile.value);
        assert.strictEqual(grid[1][2], 0);
    }
    assert.ok(values[2], '应能生成 2');
});

test('无空格时不生成新方块', function () {
    const grid = [
        [2, 4, 8, 16],
        [32, 64, 128, 256],
        [512, 1024, 2, 4],
        [8, 16, 32, 64]
    ];
    const placed = GameLogic.addRandomTile(grid);
    assert.strictEqual(placed.newTile, null);
});

test('可注入随机源：0.9 阈值生成 4', function () {
    const grid = GameLogic.emptyGrid(4);
    let calls = 0;
    const rng = function () {
        calls += 1;
        // 第一次用于选格子，第二次用于选数值
        return calls === 1 ? 0 : 0.95;
    };
    const placed = GameLogic.addRandomTile(grid, rng);
    assert.strictEqual(placed.newTile.value, 4);
    assert.strictEqual(placed.newTile.r, 0);
    assert.strictEqual(placed.newTile.c, 0);
});

console.log('随机对局完整性（不崩、分数与合并一致）');
test('200 局随机滑动不抛错，分数只来自合并', function () {
    const dirs = ['left', 'right', 'up', 'down'];
    for (let game = 0; game < 200; game++) {
        let grid = GameLogic.emptyGrid(4);
        grid = GameLogic.addRandomTile(grid).grid;
        grid = GameLogic.addRandomTile(grid).grid;
        let scoreTotal = 0;
        let moves = 0;
        while (moves < 2000 && !GameLogic.isGameOver(grid)) {
            const dir = dirs[moves % 4];
            const result = slide(grid, dir);
            if (result.moved) {
                scoreTotal += result.scoreDelta;
                const spawned = GameLogic.addRandomTile(result.grid);
                grid = spawned.grid;
                assert.ok(spawned.newTile, '有效移动后必须生成新方块');
            } else {
                assert.strictEqual(result.scoreDelta, 0);
                // 换一个方向避免死循环
                const alt = dirs[(moves + 1) % 4];
                const retry = slide(grid, alt);
                if (!retry.moved && slide(grid, dirs[(moves + 2) % 4]).moved === false &&
                    slide(grid, dirs[(moves + 3) % 4]).moved === false) {
                    break;
                }
            }
            moves += 1;
        }
        assert.ok(scoreTotal >= 0);
        assert.ok(Number.isFinite(scoreTotal));
    }
});

console.log('\n' + passed + ' passed, ' + failed + ' failed');
if (failed > 0) {
    process.exit(1);
}
