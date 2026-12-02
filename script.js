// Chess piece unicode characters
const PIECES = {
  white: {
    king: "♔",
    queen: "♕",
    rook: "♖",
    bishop: "♗",
    knight: "♘",
    pawn: "♙",
  },
  black: {
    king: "♚",
    queen: "♛",
    rook: "♜",
    bishop: "♝",
    knight: "♞",
    pawn: "♟",
  },
};

// Bespoke AI-Generated Fantasy Pieces Configuration
const CUSTOM_PIECES = {
  knight: {
    label: "Winged Knights",
    white: {
      title: "Celestial Pegasus Knight",
      role: "White Knight",
      image: "assets/pieces/white_knight.jpg",
      lore: "A radiant champion astride a celestial winged pegasus, wielding sunfire with mythic mobility to leap gracefully over enemy ranks.",
      theme: "Celestial Gold & Pearl Marble",
      movement: "L-shaped jump, leaping freely past blocking units",
    },
    black: {
      title: "Obsidian Aether Knight",
      role: "Black Knight",
      image: "assets/pieces/black_knight.jpg",
      lore: "An armored valkyrie in gold-trimmed obsidian astride a winged nightstallion, launching devastating tactical strikes from shadow.",
      theme: "Obsidian Stone & Gilded Armor",
      movement: "L-shaped jump, leaping freely past blocking units",
    },
  },
  queen: {
    label: "Cosmic & Crimson Queens",
    white: {
      title: "Cosmic Astral Empress",
      role: "White Queen",
      image: "assets/pieces/white_queen.jpg",
      lore: "Sovereign of the celestial expanse, crowned in starfire and holding dominion across ranks, files, and diagonals throughout the chessboard.",
      theme: "Cosmic Nebula & Starlight Crystal",
      movement: "Any number of vacant squares in any direction",
    },
    black: {
      title: "Crimson Magma Empress",
      role: "Black Queen",
      image: "assets/pieces/black_queen.jpg",
      lore: "Forged in subterranean spires of volcanic magma crystals and dark iron, wielding supreme power and unyielding command.",
      theme: "Volcanic Ruby & Obsidian Armor",
      movement: "Any number of vacant squares in any direction",
    },
  },
};

let customPieceSettings = {
  allEnabled: true,
  pieces: {
    knight: true,
    queen: true,
  },
};

function isCustomPieceActive(pieceType) {
  if (!customPieceSettings.allEnabled) return false;
  return !!(customPieceSettings.pieces[pieceType] && CUSTOM_PIECES[pieceType]);
}

// Initial board setup
const INITIAL_BOARD = [
  ["r", "n", "b", "q", "k", "b", "n", "r"],
  ["p", "p", "p", "p", "p", "p", "p", "p"],
  [null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null],
  [null, null, null, null, null, null, null, null],
  ["P", "P", "P", "P", "P", "P", "P", "P"],
  ["R", "N", "B", "Q", "K", "B", "N", "R"],
];

// Game State
let board = [];
let currentTurn = "white";
let selectedSquare = null;
let validMoves = [];
let moveHistory = [];
let capturedByWhite = [];
let capturedByBlack = [];
let gameOver = false;
let moveStack = [];
let promotionPending = null;
let lastMove = null;
let soundEnabled = true;

// Castling rights
let castlingRights = {
  white: { kingSide: true, queenSide: true },
  black: { kingSide: true, queenSide: true },
};

// En passant target { row, col } (the square where capturing pawn lands)
let enPassantTarget = null;

// ==========================================
// 🔊 Web Audio API Sound Effects Synthesizer
// ==========================================
class SoundFX {
  constructor() {
    this.ctx = null;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume();
    }
  }

  playTone(freq, type, duration, gainLevel = 0.15) {
    if (!soundEnabled) return;
    try {
      this.init();
      if (!this.ctx) return;

      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(freq, this.ctx.currentTime);

      gain.gain.setValueAtTime(gainLevel, this.ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        this.ctx.currentTime + duration
      );

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start();
      osc.stop(this.ctx.currentTime + duration);
    } catch (e) {
      // Audio autoplay policy or unavailable
    }
  }

  move() {
    this.playTone(320, "triangle", 0.12, 0.2);
  }

  capture() {
    this.playTone(180, "sine", 0.18, 0.35);
  }

  check() {
    this.playTone(620, "square", 0.22, 0.15);
    setTimeout(() => this.playTone(780, "square", 0.25, 0.15), 90);
  }

  castle() {
    this.playTone(280, "triangle", 0.1, 0.25);
    setTimeout(() => this.playTone(360, "triangle", 0.14, 0.25), 110);
  }

  customMove(isCapture = false) {
    if (!soundEnabled) return;
    if (isCapture) {
      this.playTone(330, "sawtooth", 0.16, 0.25);
      setTimeout(() => this.playTone(660, "triangle", 0.22, 0.28), 60);
    } else {
      this.playTone(523.25, "sine", 0.12, 0.2);
      setTimeout(() => this.playTone(783.99, "sine", 0.16, 0.18), 50);
    }
  }

  victory() {
    [440, 554, 659, 880].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, "triangle", 0.3, 0.2), idx * 120);
    });
  }
}

const sounds = new SoundFX();

function toggleSound() {
  soundEnabled = !soundEnabled;
  const btn = document.getElementById("sound-btn");
  if (btn) {
    btn.textContent = soundEnabled ? "🔊" : "🔇";
  }
}

// ==========================================
// 🎮 Game Initialization & Reset
// ==========================================
function initGame() {
  board = JSON.parse(JSON.stringify(INITIAL_BOARD));
  currentTurn = "white";
  selectedSquare = null;
  validMoves = [];
  moveHistory = [];
  capturedByWhite = [];
  capturedByBlack = [];
  gameOver = false;
  moveStack = [];
  lastMove = null;
  promotionPending = null;
  enPassantTarget = null;
  castlingRights = {
    white: { kingSide: true, queenSide: true },
    black: { kingSide: true, queenSide: true },
  };

  closePromotionModal();
  renderBoard();
  updateInfo();
  updateGameStatus();
  renderShowcase();
}

function resetGame() {
  initGame();
}

// ==========================================
// 🎨 Board Rendering & UI
// ==========================================
function renderBoard() {
  const boardElement = document.getElementById("chessboard");
  boardElement.innerHTML = "";

  const checkedKingSquare = getCheckedKingSquare();

  for (let row = 0; row < 8; row++) {
    for (let col = 0; col < 8; col++) {
      const square = document.createElement("div");
      const isLight = (row + col) % 2 === 0;
      square.className = `square ${isLight ? "light" : "dark"}`;
      square.dataset.row = row;
      square.dataset.col = col;

      // Coordinate labels
      if (col === 0) {
        const rank = document.createElement("span");
        rank.className = "coord-rank";
        rank.textContent = 8 - row;
        square.appendChild(rank);
      }
      if (row === 7) {
        const file = document.createElement("span");
        file.className = "coord-file";
        file.textContent = String.fromCharCode(97 + col);
        square.appendChild(file);
      }

      // Check pulse highlight
      if (
        checkedKingSquare &&
        checkedKingSquare.row === row &&
        checkedKingSquare.col === col
      ) {
        square.classList.add("check");
      }

      // Piece rendering
      const piece = board[row][col];
      if (piece) {
        const pieceElement = createPieceElement(piece, row, col);
        square.appendChild(pieceElement);
      }

      // Click event
      square.addEventListener("click", () => handleSquareClick(row, col));

      // Drag & Drop square events
      square.addEventListener("dragover", (e) => handleDragOver(e, row, col));
      square.addEventListener("dragleave", () => handleDragLeave(square));
      square.addEventListener("drop", (e) => handleDrop(e, row, col));

      boardElement.appendChild(square);
    }
  }

  highlightMoves();
}

function createPieceElement(piece, row, col) {
  const pieceColor = piece === piece.toUpperCase() ? "white" : "black";
  const type = getPieceType(piece.toLowerCase());
  const pieceElement = document.createElement("span");
  pieceElement.className = `piece ${pieceColor}`;

  if (isCustomPieceActive(type)) {
    pieceElement.classList.add("custom-piece", `custom-${type}`);
    const customData = CUSTOM_PIECES[type][pieceColor];
    const img = document.createElement("img");
    img.src = customData.image;
    img.alt = `${pieceColor} ${customData.title}`;
    img.title = `${customData.title} (${pieceColor})`;
    img.className = "custom-piece-img";
    img.draggable = false;
    pieceElement.appendChild(img);
  } else {
    pieceElement.textContent = getPieceSymbol(piece);
  }

  // Drag & Drop setup
  pieceElement.draggable = true;
  pieceElement.addEventListener("dragstart", (e) =>
    handleDragStart(e, row, col)
  );
  pieceElement.addEventListener("dragend", handleDragEnd);

  return pieceElement;
}

function getPieceSymbol(piece) {
  const color = piece === piece.toUpperCase() ? "white" : "black";
  const type = piece.toLowerCase();
  return PIECES[color][getPieceType(type)];
}

function getPieceType(type) {
  const types = {
    k: "king",
    q: "queen",
    r: "rook",
    b: "bishop",
    n: "knight",
    p: "pawn",
  };
  return types[type];
}

function isPieceColor(piece, color) {
  if (!piece) return false;
  return color === "white"
    ? piece === piece.toUpperCase()
    : piece === piece.toLowerCase();
}

function getCheckedKingSquare() {
  if (!isInCheck(currentTurn)) return null;
  const kingChar = currentTurn === "white" ? "K" : "k";
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === kingChar) return { row: r, col: c };
    }
  }
  return null;
}

// Highlight valid moves, selections, and last move
function highlightMoves() {
  document.querySelectorAll(".square").forEach((square) => {
    square.classList.remove(
      "selected",
      "valid-move",
      "valid-capture",
      "last-move"
    );
  });

  // Last move highlight
  if (lastMove) {
    const fromEl = document.querySelector(
      `[data-row="${lastMove.fromRow}"][data-col="${lastMove.fromCol}"]`
    );
    const toEl = document.querySelector(
      `[data-row="${lastMove.toRow}"][data-col="${lastMove.toCol}"]`
    );
    if (fromEl) fromEl.classList.add("last-move");
    if (toEl) toEl.classList.add("last-move");
  }

  // Selected square highlight
  if (selectedSquare) {
    const selectedEl = document.querySelector(
      `[data-row="${selectedSquare.row}"][data-col="${selectedSquare.col}"]`
    );
    if (selectedEl) selectedEl.classList.add("selected");
  }

  // Valid move target highlights
  validMoves.forEach((move) => {
    const moveEl = document.querySelector(
      `[data-row="${move.row}"][data-col="${move.col}"]`
    );
    if (moveEl) {
      if (board[move.row][move.col] || move.enPassant) {
        moveEl.classList.add("valid-capture");
      } else {
        moveEl.classList.add("valid-move");
      }
    }
  });
}

// ==========================================
// 🖱️ Interaction: Click & Drag-and-Drop
// ==========================================
function handleSquareClick(row, col) {
  if (gameOver || promotionPending) return;

  const piece = board[row][col];
  const isOwnPiece = piece && isPieceColor(piece, currentTurn);

  // If clicking own piece, select it and show valid moves
  if (isOwnPiece) {
    selectedSquare = { row, col };
    validMoves = getValidMoves(row, col);
    highlightMoves();
    return;
  }

  // If clicking destination square for selected piece
  if (selectedSquare) {
    const matchedMove = validMoves.find(
      (m) => m.row === row && m.col === col
    );
    if (matchedMove) {
      makeMove(selectedSquare.row, selectedSquare.col, row, col, matchedMove);
    }
    selectedSquare = null;
    validMoves = [];
    highlightMoves();
  }
}

let draggedFrom = null;

function handleDragStart(e, row, col) {
  if (gameOver || promotionPending) {
    e.preventDefault();
    return;
  }

  const piece = board[row][col];
  if (!piece || !isPieceColor(piece, currentTurn)) {
    e.preventDefault();
    return;
  }

  draggedFrom = { row, col };
  selectedSquare = { row, col };
  validMoves = getValidMoves(row, col);
  highlightMoves();

  e.target.classList.add("dragging");
  e.dataTransfer.setData("text/plain", `${row},${col}`);
  e.dataTransfer.effectAllowed = "move";
}

function handleDragEnd(e) {
  e.target.classList.remove("dragging");
  document.querySelectorAll(".square").forEach((sq) => {
    sq.classList.remove("drag-over");
  });
}

function handleDragOver(e, row, col) {
  if (!draggedFrom) return;
  const isMoveValid = validMoves.some((m) => m.row === row && m.col === col);
  if (isMoveValid) {
    e.preventDefault();
    e.currentTarget.classList.add("drag-over");
    e.dataTransfer.dropEffect = "move";
  }
}

function handleDragLeave(square) {
  square.classList.remove("drag-over");
}

function handleDrop(e, row, col) {
  e.preventDefault();
  e.currentTarget.classList.remove("drag-over");
  if (!draggedFrom) return;

  const matchedMove = validMoves.find(
    (m) => m.row === row && m.col === col
  );

  if (matchedMove) {
    makeMove(draggedFrom.row, draggedFrom.col, row, col, matchedMove);
  }

  draggedFrom = null;
  selectedSquare = null;
  validMoves = [];
  highlightMoves();
}

// ==========================================
// 🛡️ Attack Detection (Geometric & Fast)
// NEVER call getValidMoves() here to prevent recursion!
// ==========================================
function isSquareAttacked(row, col, defendingColor) {
  const attackerColor = defendingColor === "white" ? "black" : "white";

  // 1. Pawn Attacks
  // If attacker is white, pawn is at row + 1 attacking up
  // If attacker is black, pawn is at row - 1 attacking down
  const pawnRow = attackerColor === "white" ? row + 1 : row - 1;
  const pawnChar = attackerColor === "white" ? "P" : "p";
  for (const dc of [-1, 1]) {
    const pc = col + dc;
    if (isValidSquare(pawnRow, pc) && board[pawnRow][pc] === pawnChar) {
      return true;
    }
  }

  // 2. Knight Attacks
  const knightOffsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];
  const knightChar = attackerColor === "white" ? "N" : "n";
  for (const [dr, dc] of knightOffsets) {
    const nr = row + dr;
    const nc = col + dc;
    if (isValidSquare(nr, nc) && board[nr][nc] === knightChar) {
      return true;
    }
  }

  // 3. Sliding Orthogonal Attacks (Rook / Queen)
  const rookDirs = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  for (const [dr, dc] of rookDirs) {
    let r = row + dr;
    let c = col + dc;
    while (isValidSquare(r, c)) {
      const p = board[r][c];
      if (p) {
        if (
          isPieceColor(p, attackerColor) &&
          (p.toLowerCase() === "r" || p.toLowerCase() === "q")
        ) {
          return true;
        }
        break; // Blocked by any piece
      }
      r += dr;
      c += dc;
    }
  }

  // 4. Sliding Diagonal Attacks (Bishop / Queen)
  const bishopDirs = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
  for (const [dr, dc] of bishopDirs) {
    let r = row + dr;
    let c = col + dc;
    while (isValidSquare(r, c)) {
      const p = board[r][c];
      if (p) {
        if (
          isPieceColor(p, attackerColor) &&
          (p.toLowerCase() === "b" || p.toLowerCase() === "q")
        ) {
          return true;
        }
        break; // Blocked by any piece
      }
      r += dr;
      c += dc;
    }
  }

  // 5. King Adjacency Attacks
  const kingChar = attackerColor === "white" ? "K" : "k";
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const kr = row + dr;
      const kc = col + dc;
      if (isValidSquare(kr, kc) && board[kr][kc] === kingChar) {
        return true;
      }
    }
  }

  return false;
}

function isInCheck(color) {
  const kingChar = color === "white" ? "K" : "k";
  let kingRow = -1;
  let kingCol = -1;

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c] === kingChar) {
        kingRow = r;
        kingCol = c;
        break;
      }
    }
    if (kingRow !== -1) break;
  }

  if (kingRow === -1) return false;
  return isSquareAttacked(kingRow, kingCol, color);
}

// Check if moving piece leaves king in check
function wouldBeInCheck(fromRow, fromCol, toRow, toCol, color, isEnPassant = false) {
  const movingPiece = board[fromRow][fromCol];
  const targetPiece = board[toRow][toCol];

  // Temporary move
  board[toRow][toCol] = movingPiece;
  board[fromRow][fromCol] = null;

  let epCapturedPiece = null;
  let epRow = null;
  if (isEnPassant) {
    epRow = color === "white" ? toRow + 1 : toRow - 1;
    epCapturedPiece = board[epRow][toCol];
    board[epRow][toCol] = null;
  }

  const inCheck = isInCheck(color);

  // Undo temporary move
  board[fromRow][fromCol] = movingPiece;
  board[toRow][toCol] = targetPiece;
  if (isEnPassant && epRow !== null) {
    board[epRow][toCol] = epCapturedPiece;
  }

  return inCheck;
}

// ==========================================
// ♟️ Move Generation
// ==========================================
function getValidMoves(row, col) {
  const piece = board[row][col];
  if (!piece) return [];

  const color = piece === piece.toUpperCase() ? "white" : "black";
  const type = piece.toLowerCase();
  let moves = [];

  switch (type) {
    case "p":
      moves = getPawnMoves(row, col, color);
      break;
    case "r":
      moves = getRookMoves(row, col, color);
      break;
    case "n":
      moves = getKnightMoves(row, col, color);
      break;
    case "b":
      moves = getBishopMoves(row, col, color);
      break;
    case "q":
      moves = getQueenMoves(row, col, color);
      break;
    case "k":
      moves = getKingMoves(row, col, color);
      break;
  }

  // Filter out moves that leave or put king in check
  return moves.filter(
    (move) => !wouldBeInCheck(row, col, move.row, move.col, color, move.enPassant)
  );
}

function getPawnMoves(row, col, color) {
  const moves = [];
  const direction = color === "white" ? -1 : 1;
  const startRow = color === "white" ? 6 : 1;

  // Single square push
  const forwardRow = row + direction;
  if (isValidSquare(forwardRow, col) && !board[forwardRow][col]) {
    moves.push({ row: forwardRow, col });

    // Double square push from start
    const doubleRow = row + 2 * direction;
    if (row === startRow && !board[doubleRow][col]) {
      moves.push({ row: doubleRow, col });
    }
  }

  // Diagonal Captures
  for (const dc of [-1, 1]) {
    const targetRow = row + direction;
    const targetCol = col + dc;
    if (isValidSquare(targetRow, targetCol)) {
      const targetPiece = board[targetRow][targetCol];
      if (targetPiece && isEnemy(targetPiece, color)) {
        moves.push({ row: targetRow, col: targetCol });
      }
      // En Passant capture
      if (
        enPassantTarget &&
        enPassantTarget.row === targetRow &&
        enPassantTarget.col === targetCol
      ) {
        moves.push({ row: targetRow, col: targetCol, enPassant: true });
      }
    }
  }

  return moves;
}

function getRookMoves(row, col, color) {
  return getSlidingMoves(row, col, color, [
    [0, 1], [0, -1], [1, 0], [-1, 0],
  ]);
}

function getBishopMoves(row, col, color) {
  return getSlidingMoves(row, col, color, [
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ]);
}

function getQueenMoves(row, col, color) {
  return getSlidingMoves(row, col, color, [
    [0, 1], [0, -1], [1, 0], [-1, 0],
    [1, 1], [1, -1], [-1, 1], [-1, -1],
  ]);
}

function getSlidingMoves(row, col, color, directions) {
  const moves = [];
  for (const [dr, dc] of directions) {
    let r = row + dr;
    let c = col + dc;
    while (isValidSquare(r, c)) {
      const target = board[r][c];
      if (!target) {
        moves.push({ row: r, col: c });
      } else {
        if (isEnemy(target, color)) {
          moves.push({ row: r, col: c });
        }
        break;
      }
      r += dr;
      c += dc;
    }
  }
  return moves;
}

function getKnightMoves(row, col, color) {
  const moves = [];
  const offsets = [
    [-2, -1], [-2, 1], [-1, -2], [-1, 2],
    [1, -2], [1, 2], [2, -1], [2, 1],
  ];

  for (const [dr, dc] of offsets) {
    const r = row + dr;
    const c = col + dc;
    if (isValidSquare(r, c)) {
      const target = board[r][c];
      if (!target || isEnemy(target, color)) {
        moves.push({ row: r, col: c });
      }
    }
  }
  return moves;
}

function getKingMoves(row, col, color) {
  const moves = [];
  const offsets = [
    [-1, -1], [-1, 0], [-1, 1],
    [0, -1],           [0, 1],
    [1, -1],  [1, 0],  [1, 1],
  ];

  for (const [dr, dc] of offsets) {
    const r = row + dr;
    const c = col + dc;
    if (isValidSquare(r, c)) {
      const target = board[r][c];
      if (!target || isEnemy(target, color)) {
        moves.push({ row: r, col: c });
      }
    }
  }

  // Castling moves (only if king is not currently in check)
  if (!isInCheck(color)) {
    const kingRow = color === "white" ? 7 : 0;
    if (row === kingRow && col === 4) {
      // King-side Castling
      if (castlingRights[color].kingSide) {
        if (
          !board[kingRow][5] &&
          !board[kingRow][6] &&
          !isSquareAttacked(kingRow, 5, color) &&
          !isSquareAttacked(kingRow, 6, color) &&
          board[kingRow][7] === (color === "white" ? "R" : "r")
        ) {
          moves.push({ row: kingRow, col: 6, castling: "kingSide" });
        }
      }

      // Queen-side Castling
      if (castlingRights[color].queenSide) {
        if (
          !board[kingRow][1] &&
          !board[kingRow][2] &&
          !board[kingRow][3] &&
          !isSquareAttacked(kingRow, 2, color) &&
          !isSquareAttacked(kingRow, 3, color) &&
          board[kingRow][0] === (color === "white" ? "R" : "r")
        ) {
          moves.push({ row: kingRow, col: 2, castling: "queenSide" });
        }
      }
    }
  }

  return moves;
}

function isValidSquare(row, col) {
  return row >= 0 && row < 8 && col >= 0 && col < 8;
}

function isEnemy(piece, color) {
  return color === "white"
    ? piece === piece.toLowerCase()
    : piece === piece.toUpperCase();
}

// ==========================================
// 🚀 Move Execution & Logic
// ==========================================
function makeMove(fromRow, fromCol, toRow, toCol, moveDetails = {}) {
  const piece = board[fromRow][fromCol];
  const color = piece === piece.toUpperCase() ? "white" : "black";
  const captured = board[toRow][toCol];
  const isEnPassant = moveDetails.enPassant;
  const isCastling = moveDetails.castling;

  // Save current state for undo
  const state = {
    board: JSON.parse(JSON.stringify(board)),
    currentTurn,
    castlingRights: JSON.parse(JSON.stringify(castlingRights)),
    enPassantTarget: enPassantTarget ? { ...enPassantTarget } : null,
    moveHistory: moveHistory.map((m) => ({ ...m })),
    capturedByWhite: [...capturedByWhite],
    capturedByBlack: [...capturedByBlack],
    lastMove: lastMove ? { ...lastMove } : null,
  };
  moveStack.push(state);

  // Check if this move requires pawn promotion
  const isPawnPromotion =
    piece.toLowerCase() === "p" && (toRow === 0 || toRow === 7);

  if (isPawnPromotion) {
    promotionPending = {
      fromRow,
      fromCol,
      toRow,
      toCol,
      color,
      captured,
    };
    showPromotionModal(color);
    return;
  }

  completeMove(fromRow, fromCol, toRow, toCol, piece, captured, isCastling, isEnPassant);
}

function completeMove(
  fromRow,
  fromCol,
  toRow,
  toCol,
  piece,
  captured,
  isCastling,
  isEnPassant,
  promotedTo = null
) {
  const color = piece === piece.toUpperCase() ? "white" : "black";
  let capturedPiece = captured;

  // Handle normal capture
  if (captured) {
    if (color === "white") {
      capturedByWhite.push(captured);
    } else {
      capturedByBlack.push(captured);
    }
  }

  // Handle en passant capture
  if (isEnPassant) {
    const epRow = color === "white" ? toRow + 1 : toRow - 1;
    capturedPiece = board[epRow][toCol];
    if (color === "white") {
      capturedByWhite.push(capturedPiece);
    } else {
      capturedByBlack.push(capturedPiece);
    }
    board[epRow][toCol] = null;
  }

  // Handle castling rook movement
  if (piece.toLowerCase() === "k" && Math.abs(toCol - fromCol) === 2) {
    if (toCol === 6) {
      // King side
      board[toRow][5] = board[toRow][7];
      board[toRow][7] = null;
    } else if (toCol === 2) {
      // Queen side
      board[toRow][3] = board[toRow][0];
      board[toRow][0] = null;
    }
    sounds.castle();
  } else if (isCustomPieceActive(getPieceType(piece.toLowerCase()))) {
    sounds.customMove(!!capturedPiece);
  } else if (capturedPiece) {
    sounds.capture();
  } else {
    sounds.move();
  }

  // Update castling rights if King moves
  if (piece.toLowerCase() === "k") {
    castlingRights[color].kingSide = false;
    castlingRights[color].queenSide = false;
  }

  // Update castling rights if Rook moves from starting corner
  if (piece.toLowerCase() === "r") {
    if (fromRow === (color === "white" ? 7 : 0)) {
      if (fromCol === 0) castlingRights[color].queenSide = false;
      if (fromCol === 7) castlingRights[color].kingSide = false;
    }
  }

  // Update castling rights if Rook is captured in corner
  if (toRow === 7 && toCol === 0) castlingRights.white.queenSide = false;
  if (toRow === 7 && toCol === 7) castlingRights.white.kingSide = false;
  if (toRow === 0 && toCol === 0) castlingRights.black.queenSide = false;
  if (toRow === 0 && toCol === 7) castlingRights.black.kingSide = false;

  // Move the piece (or place promoted piece)
  board[toRow][toCol] = promotedTo ? promotedTo : piece;
  board[fromRow][fromCol] = null;

  // Set en passant target for double pawn push
  if (piece.toLowerCase() === "p" && Math.abs(toRow - fromRow) === 2) {
    enPassantTarget = { row: (fromRow + toRow) / 2, col: fromCol };
  } else {
    enPassantTarget = null;
  }

  // Record move history in standard algebraic notation
  const notation = getMoveNotation(
    fromRow,
    fromCol,
    toRow,
    toCol,
    piece,
    capturedPiece,
    promotedTo
  );
  recordMove(notation);

  lastMove = { fromRow, fromCol, toRow, toCol };

  // Switch Turn
  currentTurn = currentTurn === "white" ? "black" : "white";

  renderBoard();
  updateInfo();
  checkGameEnd();
}

// ==========================================
// 👑 Pawn Promotion Handling
// ==========================================
function showPromotionModal(color) {
  const modal = document.getElementById("promotion-modal");
  const optionsContainer = document.getElementById("promotion-options");
  optionsContainer.innerHTML = "";

  const options = [
    { type: "queen", symbol: PIECES[color].queen },
    { type: "rook", symbol: PIECES[color].rook },
    { type: "bishop", symbol: PIECES[color].bishop },
    { type: "knight", symbol: PIECES[color].knight },
  ];

  options.forEach((opt) => {
    const btn = document.createElement("div");
    btn.className = `promotion-option ${color}`;

    if (isCustomPieceActive(opt.type)) {
      btn.classList.add("custom-promotion-option");
      const customData = CUSTOM_PIECES[opt.type][color];
      const img = document.createElement("img");
      img.src = customData.image;
      img.alt = customData.title;
      img.className = "custom-piece-img promo-img";
      btn.appendChild(img);
      btn.title = customData.title;
    } else {
      btn.textContent = opt.symbol;
    }

    btn.onclick = () => promotePiece(opt.type);
    optionsContainer.appendChild(btn);
  });

  modal.classList.add("active");
}

function closePromotionModal() {
  const modal = document.getElementById("promotion-modal");
  if (modal) modal.classList.remove("active");
  promotionPending = null;
}

function promotePiece(pieceType) {
  if (!promotionPending) return;

  const { fromRow, fromCol, toRow, toCol, color, captured } =
    promotionPending;

  // Map piece type to character: Queen -> Q, Rook -> R, Bishop -> B, Knight -> N
  const symbolMap = { queen: "Q", rook: "R", bishop: "B", knight: "N" };
  const baseChar = symbolMap[pieceType] || "Q";
  const promotedChar = color === "white" ? baseChar : baseChar.toLowerCase();

  closePromotionModal();

  const originalPawn = color === "white" ? "P" : "p";
  completeMove(
    fromRow,
    fromCol,
    toRow,
    toCol,
    originalPawn,
    captured,
    false,
    false,
    promotedChar
  );
}

// ==========================================
// 📝 Move History & Notation
// ==========================================
function getMoveNotation(
  fromRow,
  fromCol,
  toRow,
  toCol,
  piece,
  captured,
  promotedTo = null
) {
  const file = String.fromCharCode(97 + fromCol);
  const toFile = String.fromCharCode(97 + toCol);
  const toRank = 8 - toRow;
  const pieceType = piece.toLowerCase();

  let notation = "";

  // Castling notation
  if (pieceType === "k" && Math.abs(toCol - fromCol) === 2) {
    return toCol === 6 ? "O-O" : "O-O-O";
  }

  // Piece prefix
  if (pieceType !== "p") {
    notation += pieceType.toUpperCase();
  }

  // Capture notation
  if (captured) {
    if (pieceType === "p") {
      notation += file + "x";
    } else {
      notation += "x";
    }
  }

  notation += toFile + toRank;

  // Promotion notation
  if (promotedTo) {
    notation += "=" + promotedTo.toUpperCase();
  }

  return notation;
}

function recordMove(notation) {
  if (currentTurn === "white") {
    moveHistory.push({ white: notation, black: "" });
  } else {
    if (moveHistory.length > 0) {
      moveHistory[moveHistory.length - 1].black = notation;
    } else {
      moveHistory.push({ white: "...", black: notation });
    }
  }
}

// ==========================================
// ↩️ Undo Move
// ==========================================
function undoMove() {
  if (moveStack.length === 0) return;

  closePromotionModal();

  const state = moveStack.pop();
  board = state.board;
  currentTurn = state.currentTurn;
  castlingRights = state.castlingRights;
  enPassantTarget = state.enPassantTarget;
  moveHistory = state.moveHistory.map((m) => ({ ...m }));
  capturedByWhite = [...state.capturedByWhite];
  capturedByBlack = [...state.capturedByBlack];
  lastMove = state.lastMove;
  gameOver = false;
  selectedSquare = null;
  validMoves = [];

  renderBoard();
  updateInfo();
  updateGameStatus();
}

// ==========================================
// 📊 Game Status & Check/Checkmate
// ==========================================
function hasAnyValidMoves(color) {
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (piece && isPieceColor(piece, color)) {
        const moves = getValidMoves(r, c);
        if (moves.length > 0) return true;
      }
    }
  }
  return false;
}

function checkGameEnd() {
  const hasMoves = hasAnyValidMoves(currentTurn);
  const inCheck = isInCheck(currentTurn);

  const statusEl = document.getElementById("game-status");
  statusEl.classList.remove("alert");

  if (!hasMoves) {
    gameOver = true;
    if (inCheck) {
      const winner = currentTurn === "white" ? "Black" : "White";
      statusEl.textContent = `Checkmate! ${winner} wins!`;
      statusEl.classList.add("alert");
      sounds.victory();
    } else {
      statusEl.textContent = "Stalemate! Game is a draw.";
    }
  } else if (inCheck) {
    statusEl.textContent = `${currentTurn.charAt(0).toUpperCase() + currentTurn.slice(1)} is in Check!`;
    statusEl.classList.add("alert");
    sounds.check();
  } else {
    statusEl.textContent = "";
  }
}

function updateGameStatus() {
  const statusEl = document.getElementById("game-status");
  statusEl.textContent = "";
  statusEl.classList.remove("alert");
}

function getPieceBadgeHTML(piece) {
  const pieceColor = piece === piece.toUpperCase() ? "white" : "black";
  const type = getPieceType(piece.toLowerCase());
  if (isCustomPieceActive(type)) {
    const custom = CUSTOM_PIECES[type][pieceColor];
    return `<span class="piece ${pieceColor} custom-piece captured-token" title="${custom.title}">
      <img src="${custom.image}" alt="${custom.title}" class="custom-piece-img captured-img" />
    </span>`;
  }
  return `<span class="piece ${pieceColor}">${getPieceSymbol(piece)}</span>`;
}

function updateInfo() {
  // Current Turn
  const turnEl = document.getElementById("current-turn");
  if (turnEl) {
    turnEl.textContent =
      currentTurn.charAt(0).toUpperCase() + currentTurn.slice(1);
  }

  // Captured Pieces
  const capWhiteEl = document.getElementById("captured-white");
  if (capWhiteEl) {
    capWhiteEl.innerHTML = capturedByWhite
      .map((p) => getPieceBadgeHTML(p))
      .join("");
  }

  const capBlackEl = document.getElementById("captured-black");
  if (capBlackEl) {
    capBlackEl.innerHTML = capturedByBlack
      .map((p) => getPieceBadgeHTML(p))
      .join("");
  }

  // Move History Table
  const movesListEl = document.getElementById("moves-list");
  if (movesListEl) {
    movesListEl.innerHTML = moveHistory
      .map(
        (move, idx) => `
        <div class="move-row">
          <span class="move-num">${idx + 1}.</span>
          <span class="move-white">${move.white}</span>
          <span class="move-black">${move.black || ""}</span>
        </div>`
      )
      .join("");
    // Auto-scroll to latest move
    movesListEl.scrollTop = movesListEl.scrollHeight;
  }
}

// ==========================================
// ✨ AI Custom Pieces Showcase & Lightbox UI
// ==========================================
function renderShowcase() {
  const container = document.getElementById("showcase-cards");
  if (!container) return;

  container.innerHTML = "";

  const showcaseItems = [
    { type: "knight", color: "white" },
    { type: "knight", color: "black" },
    { type: "queen", color: "white" },
    { type: "queen", color: "black" },
  ];

  showcaseItems.forEach((item) => {
    const data = CUSTOM_PIECES[item.type][item.color];
    const isCurrentlyActive = isCustomPieceActive(item.type);

    const card = document.createElement("div");
    card.className = `showcase-card ${item.color} ${isCurrentlyActive ? "active" : "inactive"}`;
    card.onclick = () => openArtworkModal(item.type, item.color);

    card.innerHTML = `
      <div class="showcase-thumb-wrap">
        <img src="${data.image}" alt="${data.title}" class="showcase-thumb" />
        <span class="showcase-color-badge ${item.color}">${item.color.toUpperCase()}</span>
      </div>
      <div class="showcase-details">
        <div class="showcase-title">${data.title}</div>
        <div class="showcase-role">${data.role}</div>
        <button class="showcase-inspect-btn" type="button">Inspect Art 🔍</button>
      </div>
    `;

    container.appendChild(card);
  });
}

function toggleAllCustomPieces(enabled) {
  customPieceSettings.allEnabled = enabled;
  const knightToggle = document.getElementById("toggle-knight");
  const queenToggle = document.getElementById("toggle-queen");
  if (knightToggle) knightToggle.disabled = !enabled;
  if (queenToggle) queenToggle.disabled = !enabled;

  renderBoard();
  updateInfo();
  renderShowcase();
}

function togglePieceType(type, enabled) {
  customPieceSettings.pieces[type] = enabled;
  renderBoard();
  updateInfo();
  renderShowcase();
}

function openArtworkModal(type, color) {
  const data = CUSTOM_PIECES[type][color];
  const modal = document.getElementById("artwork-modal");
  if (!data || !modal) return;

  const imgEl = document.getElementById("artwork-modal-img");
  const titleEl = document.getElementById("artwork-modal-title");
  const roleEl = document.getElementById("artwork-modal-role");
  const loreEl = document.getElementById("artwork-modal-lore");
  const badgeEl = document.getElementById("artwork-modal-badge");
  const metaEl = document.getElementById("artwork-modal-meta");

  if (imgEl) imgEl.src = data.image;
  if (titleEl) titleEl.textContent = data.title;
  if (roleEl) roleEl.textContent = `${color.toUpperCase()} • ${data.role}`;
  if (loreEl) loreEl.textContent = data.lore;
  if (badgeEl) {
    badgeEl.textContent = isCustomPieceActive(type) ? "Active in Game" : "Skin Inactive";
    badgeEl.className = `artwork-badge ${isCustomPieceActive(type) ? "active" : "inactive"}`;
  }

  if (metaEl) {
    metaEl.innerHTML = `
      <div class="meta-item"><span class="meta-label">Design Aesthetic:</span> ${data.theme}</div>
      <div class="meta-item"><span class="meta-label">Tactical Power:</span> ${data.movement}</div>
    `;
  }

  modal.classList.add("active");
}

function closeArtworkModal(e) {
  const modal = document.getElementById("artwork-modal");
  if (modal) {
    modal.classList.remove("active");
  }
}

// Close modals on Escape key
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeArtworkModal();
    closePromotionModal();
  }
});

// Start game on script load
window.addEventListener("DOMContentLoaded", initGame);
if (document.readyState === "complete" || document.readyState === "interactive") {
  initGame();
}
