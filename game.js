// GAME CONFIGS
const CONFIGS = {
    beginner: { rows: 9, cols: 9, mines: 10 },
    intermediate: { rows: 16, cols: 16, mines: 40 },
    expert: { rows: 16, cols: 30, mines: 99 }
};

let currentDifficulty = 'beginner';
let rows, cols, totalMines;
let grid = []; // GRID STATE
let gameOver = false;
let gameStarted = false;
let timeElapsed = 0;
let timerInterval = null;
let flagsPlaced = 0;
let isMouseDown = false;
let chordCell = null;

// CELL OBJECT
class Cell {
    constructor(r, c) {
        this.r = r;
        this.c = c;
        this.isMine = false;
        this.isRevealed = false;
        this.isFlagged = false;
        this.isQuestion = false;
        this.neighborMines = 0;
        this.element = null;
    }
}

// SET DIFFICULTY
function setDifficulty(diff) {
    currentDifficulty = diff;
    newGame();
}

// RESET GAME
function newGame() {
    gameOver = false;
    gameStarted = false;
    timeElapsed = 0;
    clearInterval(timerInterval);
    setSmile('main');
    updateTimerDisplay();

    rows = CONFIGS[currentDifficulty].rows;
    cols = CONFIGS[currentDifficulty].cols;
    totalMines = CONFIGS[currentDifficulty].mines;
    flagsPlaced = 0;
    updateMineDisplay();

    const minefield = document.getElementById('minefield');
    minefield.innerHTML = '';
    minefield.style.gridTemplateRows = `repeat(${rows}, 16px)`;
    minefield.style.gridTemplateColumns = `repeat(${cols}, 16px)`;

    grid = [];
    for (let r = 0; r < rows; r++) {
        grid[r] = [];
        for (let c = 0; c < cols; c++) {
            const cell = new Cell(r, c);
            const div = document.createElement('div');
            div.className = 'cell';
            div.style.backgroundImage = "url('textures/tiles/blank.png')";
            
            div.addEventListener('mousedown', (e) => handleCellMouseDown(e, cell));
            div.addEventListener('mouseup', (e) => handleCellMouseUp(e, cell));
            div.addEventListener('mouseenter', () => handleCellMouseEnter(cell));
            div.addEventListener('mouseleave', () => handleCellMouseLeave(cell));
            div.addEventListener('contextmenu', (e) => e.preventDefault()); // BLOCK MENU

            cell.element = div;
            grid[r][c] = cell;
            minefield.appendChild(div);
        }
    }
}

// MAKE MINES
function generateMines(firstRow, firstCol) {
    let minesToPlace = totalMines;
    while (minesToPlace > 0) {
        let r = Math.floor(Math.random() * rows);
        let c = Math.floor(Math.random() * cols);

        if ((r !== firstRow || c !== firstCol) && !grid[r][c].isMine) {
            grid[r][c].isMine = true;
            minesToPlace--;
        }
    }

    // COUNT NEIGHBORS
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            if (!grid[r][c].isMine) {
                let count = 0;
                getNeighbors(r, c).forEach(n => {
                    if (n.isMine) count++;
                });
                grid[r][c].neighborMines = count;
            }
        }
    }
}

// GET NEIGHBORS
function getNeighbors(r, c) {
    let neighbors = [];
    for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
            if (dr === 0 && dc === 0) continue;
            let nr = r + dr;
            let nc = c + dc;
            if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) {
                neighbors.push(grid[nr][nc]);
            }
        }
    }
    return neighbors;
}

// CLEAR DEPRESSED
function clearAllDepressed() {
    if (gameOver) return; // PREVENT OVERWRITE
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            setVisualDepressed(grid[r][c], false);
        }
    }
}

// MOUSE DOWN
function handleCellMouseDown(e, cell) {
    if (gameOver) return;
    isMouseDown = true;

    if (e.buttons === 3 || (e.buttons === 1 && e.shiftKey)) { // CHORD CLICK
        setSmile('scared');
        chordCell = cell;
        clearAllDepressed();
        setChordDepressed(cell, true);
    } else if (e.buttons === 1) { // LEFT CLICK
        chordCell = null;
        setSmile('scared');
        setVisualDepressed(cell, true);
    } else if (e.buttons === 2) { // RIGHT CLICK
        toggleFlag(cell);
    }
}

// MOUSE UP
function handleCellMouseUp(e, cell) {
    if (!isMouseDown) return;
    isMouseDown = false;
    if (gameOver) return;
    setSmile('main');

    if (!gameStarted && (e.button === 0)) {
        gameStarted = true;
        generateMines(cell.r, cell.c);
        startTimer();
    }

    if (chordCell) { // RUN CHORD
        performChord(cell);
        chordCell = null;
    } else if (e.button === 0) { // LEFT RELEASE
        if (!cell.isRevealed && !cell.isFlagged) {
            revealCell(cell);
        }
    }
    
    clearAllDepressed();
    checkWinCondition();
}

// MOUSE ENTER
function handleCellMouseEnter(cell) {
    if (!isMouseDown || gameOver) return;
    setSmile('scared');
    clearAllDepressed();
    if (chordCell) {
        setChordDepressed(cell, true);
    } else {
        setVisualDepressed(cell, true);
    }
}

// MOUSE LEAVE
function handleCellMouseLeave(cell) {
    if (!isMouseDown || gameOver) return;
    setVisualDepressed(cell, false);
}

// TOGGLE FLAG
function toggleFlag(cell) {
    if (cell.isRevealed) return;

    if (!cell.isFlagged && !cell.isQuestion) {
        cell.isFlagged = true;
        flagsPlaced++;
        cell.element.style.backgroundImage = "url('textures/tiles/flag.png')";
    } else if (cell.isFlagged) {
        cell.isFlagged = false;
        flagsPlaced--;
        cell.isQuestion = true;
        cell.element.style.backgroundImage = "url('textures/tiles/question.png')";
    } else if (cell.isQuestion) {
        cell.isQuestion = false;
        cell.element.style.backgroundImage = "url('textures/tiles/blank.png')";
    }
    updateMineDisplay();
}

// REVEAL CELL
function revealCell(cell) {
    if (cell.isRevealed || cell.isFlagged) return;

    cell.isRevealed = true;

    if (cell.isMine) {
        triggerLoss(cell);
        return;
    }

    if (cell.neighborMines > 0) {
        cell.element.style.backgroundImage = `url('textures/tiles/${cell.neighborMines}.png')`;
    } else {
        cell.element.style.backgroundImage = "url('textures/tiles/blank_active.png')";
        getNeighbors(cell.r, cell.c).forEach(n => {
            if (!n.isRevealed) revealCell(n);
        });
    }
}

// VISUAL PRESS
function setVisualDepressed(cell, state) {
    if (gameOver || cell.isRevealed || cell.isFlagged) return; // PREVENT OVERWRITE
    if (state) {
        if (cell.isQuestion) {
            cell.element.style.backgroundImage = "url('textures/tiles/question_active.png')";
        } else {
            cell.element.style.backgroundImage = "url('textures/tiles/blank_active.png')";
        }
    } else {
        if (cell.isQuestion) {
            cell.element.style.backgroundImage = "url('textures/tiles/question.png')";
        } else {
            cell.element.style.backgroundImage = "url('textures/tiles/blank.png')";
        }
    }
}

// CHORD PRESS
function setChordDepressed(cell, state) {
    if (!cell.isRevealed) return;
    getNeighbors(cell.r, cell.c).forEach(n => {
        setVisualDepressed(n, state);
    });
}

// RUN CHORD
function performChord(cell) {
    setChordDepressed(cell, false);
    if (!cell.isRevealed || cell.neighborMines === 0) return;

    let flagsCount = 0;
    let neighbors = getNeighbors(cell.r, cell.c);
    neighbors.forEach(n => {
        if (n.isFlagged) flagsCount++;
    });

    if (flagsCount === cell.neighborMines) {
        neighbors.forEach(n => {
            if (!n.isRevealed && !n.isFlagged) {
                revealCell(n);
            }
        });
    }
}

// TRIGGER LOSS
function triggerLoss(explodedCell) {
    gameOver = true;
    clearInterval(timerInterval);
    setSmile('died');

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const item = grid[r][c];
            if (item.isMine) {
                if (item === explodedCell) {
                    item.element.style.backgroundImage = "url('textures/tiles/mine_active.png')";
                } else if (!item.isFlagged) {
                    item.element.style.backgroundImage = "url('textures/tiles/mine.png')";
                }
            } else {
                if (item.isFlagged) {
                    item.element.style.backgroundImage = "url('textures/tiles/mine_no.png')";
                }
            }
        }
    }
}

// CHECK WIN
function checkWinCondition() {
    if (gameOver) return;

    let won = true;
    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const cell = grid[r][c];
            if (!cell.isMine && !cell.isRevealed) {
                won = false;
                break;
            }
        }
    }

    if (won) {
        gameOver = true;
        clearInterval(timerInterval);
        setSmile('win');
        
        for (let r = 0; r < rows; r++) {
            for (let c = 0; c < cols; c++) {
                const cell = grid[r][c];
                if (cell.isMine && !cell.isFlagged) {
                    cell.isFlagged = true;
                    cell.element.style.backgroundImage = "url('textures/tiles/flag.png')";
                }
            }
        }
        flagsPlaced = totalMines;
        updateMineDisplay();
    }
}

// SET SMILE
function setSmile(state) {
    document.getElementById('smile-img').src = `textures/smile/${state}.png`;
}

// SMILE PRESS
function handleSmilePress() {
    setSmile('hold');
}

// SMILE RELEASE
function handleSmileRelease() {
    if (!gameOver) setSmile('main');
}

// START TIMER
function startTimer() {
    timerInterval = setInterval(() => {
        if (timeElapsed < 999) {
            timeElapsed++;
            updateTimerDisplay();
        }
    }, 1000);
}

// UPDATE TIMER
function updateTimerDisplay() {
    updateLcdElement('time-counter', timeElapsed);
}

// UPDATE MINES
function updateMineDisplay() {
    let count = totalMines - flagsPlaced;
    updateLcdElement('mine-counter', count);
}

// UPDATE LCD
function updateLcdElement(elementId, val) {
    const container = document.getElementById(elementId);
    container.innerHTML = '';

    let isNegative = val < 0;
    let absoluteVal = Math.abs(val);
    let digitsStr = String(absoluteVal).padStart(3, '0');

    if (digitsStr.length > 3) {
        digitsStr = '999';
    }

    for (let i = 0; i < 3; i++) {
        const img = document.createElement('img');
        img.className = 'lcd-digit';

        if (i === 0 && isNegative) {
            img.src = "textures/lcd/minus.png";
        } else {
            img.src = `textures/lcd/${digitsStr[i]}.png`;
        }
        container.appendChild(img);
    }
}

// WINDOW UP
window.addEventListener('mouseup', () => {
    if (isMouseDown) {
        isMouseDown = false;
        chordCell = null;
        if (!gameOver) setSmile('main');
        clearAllDepressed();
    }
});

// WINDOW LOAD
window.onload = () => {
    newGame();
};