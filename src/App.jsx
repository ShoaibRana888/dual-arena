import { useState, useEffect, useRef, useCallback } from "react";
import * as Ably from "ably";

const ABLY_KEY = "5QV0lg.5InNIA:w1Ol-CHMz2Odx7XuCOyLbWMW8E3z2XZ253caP1SyOEg";
const AVATARS = ["🦊","🐺","🐻","🦁","🐯","🐸","🐙","🦄","🦋","🐉","🤖","👾","🎭","🎪","🔮"];
const COLORS = ["#FF6B6B","#4ECDC4","#45B7D1","#96CEB4","#FFEAA7","#DDA0DD","#98D8C8","#F7DC6F","#BB8FCE","#85C1E9"];

const GAMES = [
  { id: "connect4",  label: "Connect Four",  emoji: "🔴", desc: "Drop pieces · 4 in a row" },
  { id: "gomoku",    label: "Gomoku",         emoji: "⚫", desc: "Place stones · 5 in a row" },
  { id: "tictactoe", label: "Tic Tac Toe",   emoji: "❌", desc: "Classic 3×3 grid" },
  { id: "battleship",label: "Battleship",     emoji: "🚢", desc: "Sink all enemy ships" },
];

const C4_ROWS = 6, C4_COLS = 7;
const GOMOKU_SIZE = 15;
const BS_SIZE = 10;
const BS_SHIPS = [
  { name: "Carrier",    size: 5 },
  { name: "Battleship", size: 4 },
  { name: "Cruiser",    size: 3 },
  { name: "Submarine",  size: 3 },
  { name: "Destroyer",  size: 2 },
];

function generateRoomCode() { return Math.random().toString(36).substring(2,6).toUpperCase(); }
function emptyC4() { return Array(C4_ROWS).fill(null).map(()=>Array(C4_COLS).fill(null)); }
function emptyGomoku() { return Array(GOMOKU_SIZE).fill(null).map(()=>Array(GOMOKU_SIZE).fill(null)); }
function emptyTTT() { return Array(9).fill(null); }
function emptyBSGrid() { return Array(BS_SIZE).fill(null).map(()=>Array(BS_SIZE).fill(0)); }

// ── Win checks ──────────────────────────────────────────────────────────────
function checkC4Win(board, row, col, p) {
  const dirs=[[0,1],[1,0],[1,1],[1,-1]];
  for(const[dr,dc]of dirs){
    let n=1;
    for(let d=1;d<4;d++){const r=row+dr*d,c=col+dc*d;if(r>=0&&r<C4_ROWS&&c>=0&&c<C4_COLS&&board[r][c]===p)n++;else break;}
    for(let d=1;d<4;d++){const r=row-dr*d,c=col-dc*d;if(r>=0&&r<C4_ROWS&&c>=0&&c<C4_COLS&&board[r][c]===p)n++;else break;}
    if(n>=4)return true;
  }
  return false;
}
function getC4WinCells(board,row,col,p){
  const dirs=[[0,1],[1,0],[1,1],[1,-1]];
  for(const[dr,dc]of dirs){
    let cells=[[row,col]];
    for(let d=1;d<4;d++){const r=row+dr*d,c=col+dc*d;if(r>=0&&r<C4_ROWS&&c>=0&&c<C4_COLS&&board[r][c]===p)cells.push([r,c]);else break;}
    for(let d=1;d<4;d++){const r=row-dr*d,c=col-dc*d;if(r>=0&&r<C4_ROWS&&c>=0&&c<C4_COLS&&board[r][c]===p)cells.push([r,c]);else break;}
    if(cells.length>=4)return cells;
  }
  return[];
}
function checkGomokuWin(board,row,col,p){
  const dirs=[[0,1],[1,0],[1,1],[1,-1]];
  for(const[dr,dc]of dirs){
    let n=1;
    for(let d=1;d<5;d++){const r=row+dr*d,c=col+dc*d;if(r>=0&&r<GOMOKU_SIZE&&c>=0&&c<GOMOKU_SIZE&&board[r][c]===p)n++;else break;}
    for(let d=1;d<5;d++){const r=row-dr*d,c=col-dc*d;if(r>=0&&r<GOMOKU_SIZE&&c>=0&&c<GOMOKU_SIZE&&board[r][c]===p)n++;else break;}
    if(n>=5)return true;
  }
  return false;
}
function getGomokuWinCells(board,row,col,p){
  const dirs=[[0,1],[1,0],[1,1],[1,-1]];
  for(const[dr,dc]of dirs){
    let cells=[[row,col]];
    for(let d=1;d<5;d++){const r=row+dr*d,c=col+dc*d;if(r>=0&&r<GOMOKU_SIZE&&c>=0&&c<GOMOKU_SIZE&&board[r][c]===p)cells.push([r,c]);else break;}
    for(let d=1;d<5;d++){const r=row-dr*d,c=col-dc*d;if(r>=0&&r<GOMOKU_SIZE&&c>=0&&c<GOMOKU_SIZE&&board[r][c]===p)cells.push([r,c]);else break;}
    if(cells.length>=5)return cells;
  }
  return[];
}
function checkTTTWin(board,p){
  const lines=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
  for(const[a,b,c]of lines)if(board[a]===p&&board[b]===p&&board[c]===p)return[a,b,c];
  return null;
}

// ── Battleship helpers ───────────────────────────────────────────────────────
function placeShipsRandom() {
  const grid = emptyBSGrid();
  const placed = [];
  for(const ship of BS_SHIPS){
    let ok=false;
    while(!ok){
      const horiz=Math.random()>0.5;
      const r=Math.floor(Math.random()*(BS_SIZE-(horiz?0:ship.size)));
      const c=Math.floor(Math.random()*(BS_SIZE-(horiz?ship.size:0)));
      let fits=true;
      const cells=[];
      for(let i=0;i<ship.size;i++){
        const nr=r+(horiz?0:i), nc=c+(horiz?i:0);
        if(grid[nr][nc]!==0){fits=false;break;}
        cells.push([nr,nc]);
      }
      if(fits){cells.forEach(([nr,nc])=>grid[nr][nc]=1);placed.push({...ship,cells});ok=true;}
    }
  }
  return{grid,ships:placed};
}

// ── Sound ────────────────────────────────────────────────────────────────────
function useSound(){
  const ctx=useRef(null);
  const play=useCallback((type)=>{
    try{
      if(!ctx.current)ctx.current=new(window.AudioContext||window.webkitAudioContext)();
      const ac=ctx.current;
      const o=ac.createOscillator(),g=ac.createGain();
      o.connect(g);g.connect(ac.destination);
      if(type==="drop"){o.frequency.setValueAtTime(440,ac.currentTime);o.frequency.exponentialRampToValueAtTime(220,ac.currentTime+0.1);g.gain.setValueAtTime(0.3,ac.currentTime);g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+0.15);o.start();o.stop(ac.currentTime+0.15);}
      else if(type==="hit"){o.frequency.setValueAtTime(300,ac.currentTime);o.frequency.exponentialRampToValueAtTime(150,ac.currentTime+0.2);g.gain.setValueAtTime(0.4,ac.currentTime);g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+0.25);o.start();o.stop(ac.currentTime+0.25);}
      else if(type==="miss"){o.frequency.value=200;g.gain.setValueAtTime(0.15,ac.currentTime);g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+0.12);o.start();o.stop(ac.currentTime+0.12);}
      else if(type==="win"){[523,659,784,1046].forEach((f,i)=>{const o2=ac.createOscillator(),g2=ac.createGain();o2.connect(g2);g2.connect(ac.destination);o2.frequency.value=f;g2.gain.setValueAtTime(0.3,ac.currentTime+i*0.12);g2.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+i*0.12+0.3);o2.start(ac.currentTime+i*0.12);o2.stop(ac.currentTime+i*0.12+0.3);});}
      else if(type==="chat"){o.frequency.value=880;g.gain.setValueAtTime(0.1,ac.currentTime);g.gain.exponentialRampToValueAtTime(0.001,ac.currentTime+0.08);o.start();o.stop(ac.currentTime+0.08);}
    }catch(e){}
  },[]);
  return play;
}

// ── Confetti ─────────────────────────────────────────────────────────────────
function Confetti(){
  const pieces=Array.from({length:60},(_,i)=>({id:i,x:Math.random()*100,delay:Math.random()*2,dur:2+Math.random()*2,color:COLORS[Math.floor(Math.random()*COLORS.length)],size:6+Math.random()*8,circle:Math.random()>0.5}));
  return(
    <div style={{position:"fixed",inset:0,pointerEvents:"none",zIndex:9999,overflow:"hidden"}}>
      <style>{`@keyframes cf{0%{transform:translateY(-20px) rotate(0deg);opacity:1}100%{transform:translateY(100vh) rotate(720deg);opacity:0}}`}</style>
      {pieces.map(p=><div key={p.id} style={{position:"absolute",left:`${p.x}%`,top:0,width:p.circle?p.size:p.size*1.5,height:p.circle?p.size:p.size*0.7,borderRadius:p.circle?"50%":"2px",background:p.color,animation:`cf ${p.dur}s ${p.delay}s ease-in forwards`}}/>)}
    </div>
  );
}

// ── CSS ───────────────────────────────────────────────────────────────────────
const CSS = `
  @keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-8px)}}
  @keyframes glow{0%,100%{text-shadow:0 0 20px #a78bfa}50%{text-shadow:0 0 40px #a78bfa,0 0 60px #7c3aed}}
  @keyframes slideIn{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0)}}
  @keyframes slideRight{from{opacity:0;transform:translateX(-16px)}to{opacity:1;transform:translateX(0)}}
  @keyframes dropIn{from{transform:translateY(-50px);opacity:0}to{transform:translateY(0);opacity:1}}
  @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.4}}
  @keyframes winPulse{0%,100%{transform:scale(1)}50%{transform:scale(1.12)}}
  @keyframes fadeIn{from{opacity:0}to{opacity:1}}
  @keyframes shake{0%,100%{transform:translateX(0)}25%{transform:translateX(-6px)}75%{transform:translateX(6px)}}
  .btn{background:linear-gradient(135deg,#7c3aed,#a78bfa);border:none;color:white;padding:11px 24px;border-radius:8px;font-family:'Courier New',monospace;font-size:14px;font-weight:bold;cursor:pointer;transition:all 0.2s;letter-spacing:1px;}
  .btn:hover{transform:translateY(-2px);box-shadow:0 8px 24px rgba(124,58,237,0.45);}
  .btn-sm{padding:7px 16px;font-size:12px;}
  .btn-green{background:linear-gradient(135deg,#166534,#4ade80);}
  .btn-red{background:linear-gradient(135deg,#7f1d1d,#f87171);}
  .btn-ghost{background:#1a1a2e;border:1px solid #333;color:#888;}
  .btn-ghost:hover{border-color:#555;color:#ccc;transform:none;box-shadow:none;}
  .inp{background:#1a1a2e;border:2px solid #333;color:#e0e0ff;padding:10px 14px;border-radius:8px;font-family:'Courier New',monospace;font-size:14px;outline:none;transition:border 0.2s;width:100%;box-sizing:border-box;}
  .inp:focus{border-color:#7c3aed;}
  .avatar-btn{width:46px;height:46px;border-radius:50%;border:3px solid transparent;cursor:pointer;font-size:20px;display:flex;align-items:center;justify-content:center;transition:all 0.15s;background:#1a1a2e;}
  .avatar-btn.sel{border-color:#a78bfa;transform:scale(1.2);background:#2d1b69;}
  .cdot{width:26px;height:26px;border-radius:50%;cursor:pointer;border:3px solid transparent;transition:all 0.15s;}
  .cdot.sel{border-color:white;transform:scale(1.3);}
  .game-card{background:#111125;border:2px solid #2a2a4a;border-radius:14px;padding:22px 16px;cursor:pointer;transition:all 0.2s;text-align:center;position:relative;}
  .game-card:hover{border-color:#7c3aed;transform:translateY(-3px);box-shadow:0 12px 32px rgba(124,58,237,0.25);}
  .game-card.proposed{border-color:#f59e0b;box-shadow:0 0 20px rgba(245,158,11,0.3);}
  .bs-cell{width:28px;height:28px;border:1px solid #1e3a5f;cursor:pointer;transition:all 0.15s;display:flex;align-items:center;justify-content:center;font-size:14px;}
  .bs-cell:hover{background:#1e3a5f;}
  @media(max-width:600px){
    .bs-cell{width:22px;height:22px;font-size:10px;}
    .game-card{padding:14px 10px;}
    .sidebar-desktop{display:none!important;}
    .chat-fab{display:flex!important;}
  }
  .chat-fab{display:none;position:fixed;bottom:16px;right:16px;z-index:200;width:48px;height:48px;border-radius:50%;background:#7c3aed;border:none;color:white;font-size:20px;cursor:pointer;align-items:center;justify-content:center;box-shadow:0 4px 20px rgba(124,58,237,0.5);}
  .chat-overlay{position:fixed;inset:0;z-index:300;background:rgba(0,0,0,0.6);display:flex;align-items:flex-end;}
  .chat-sheet{width:100%;max-height:70vh;background:#0a0a16;border-radius:16px 16px 0 0;display:flex;flex-direction:column;border-top:1px solid #2a2a4a;}
`;

// ═══════════════════════════════════════════════════════════════════════════════
export default function App() {
  const [screen, setScreen]           = useState("setup");
  const [username, setUsername]       = useState("");
  const [avatar, setAvatar]           = useState(AVATARS[0]);
  const [color, setColor]             = useState(COLORS[0]);
  const [roomCode, setRoomCode]       = useState("");
  const [joinCode, setJoinCode]       = useState("");
  const [roomState, setRoomState]     = useState(null);
  const [myId]                        = useState(()=>Math.random().toString(36).slice(2));
  const [messages, setMessages]       = useState([]);
  const [chatInput, setChatInput]     = useState("");
  const [winCells, setWinCells]       = useState([]);
  const [showConfetti, setShowConfetti] = useState(false);
  const [hoveredCol, setHoveredCol]   = useState(null);
  const [rematchVotes, setRematchVotes] = useState({});
  const [error, setError]             = useState("");
  const [proposal, setProposal]       = useState(null); // {game, fromId, fromName}
  const [showChat, setShowChat]       = useState(true);
  // Battleship local state
  const [bsPhase, setBsPhase]         = useState("place"); // place | wait | battle
  const [myGrid, setMyGrid]           = useState(()=>emptyBSGrid());
  const [myShips, setMyShips]         = useState([]);
  const [enemyGrid, setEnemyGrid]     = useState(()=>emptyBSGrid()); // shots fired by me
  const [bsReady, setBsReady]         = useState(false);
  const [bsPlacing, setBsPlacing]     = useState(null); // {shipIdx, horiz}

  const channelRef   = useRef(null);
  const ablyRef      = useRef(null);
  const roomStateRef = useRef(null);
  const chatEndRef   = useRef(null);
  const play         = useSound();

  useEffect(()=>{chatEndRef.current?.scrollIntoView({behavior:"smooth"});},[messages]);

  // ── helpers ────────────────────────────────────────────────────────────────
  const publishState = useCallback((s)=>{
    channelRef.current?.publish("state",s);
    setRoomState(s);
    roomStateRef.current=s;
  },[]);

  // ── connectToRoom ──────────────────────────────────────────────────────────
  const connectToRoom = useCallback((code, initialState)=>{
    if(ablyRef.current){try{ablyRef.current.close();}catch(e){}}
    const ably=new Ably.Realtime({key:ABLY_KEY,clientId:myId});
    ablyRef.current=ably;
    ably.connection.once("connected",()=>{
      const ch=ably.channels.get(`gameroom-${code}`);
      channelRef.current=ch;
      ch.subscribe("state",(msg)=>{setRoomState(msg.data);roomStateRef.current=msg.data;});
      ch.subscribe("chat",(msg)=>{setMessages(prev=>[...prev,msg.data]);play("chat");});
      ch.subscribe("rematch",(msg)=>{setRematchVotes(msg.data);});
      ch.subscribe("proposal",(msg)=>{setProposal(msg.data);});
      ch.subscribe("proposal-response",(msg)=>{
        if(msg.data.accepted){
          const g=msg.data.game;
          startGame(g);
        } else {
          setProposal(null);
        }
      });
      ch.subscribe("request-state",()=>{
        if(roomStateRef.current) ch.publish("state",roomStateRef.current);
      });
      ch.subscribe("bs-ready",(msg)=>{
        // opponent declared ready with their ship layout (grid only, no positions revealed)
        setRoomState(prev=>{
          if(!prev)return prev;
          const updated={...prev, bsOpponentReady: true};
          roomStateRef.current=updated;
          return updated;
        });
      });
      if(initialState){
        ch.publish("state",initialState);
        setRoomState(initialState);
        roomStateRef.current=initialState;
      }
    });
  },[myId,play]);

  // ── startGame (shared logic) ───────────────────────────────────────────────
  const startGame = useCallback((game)=>{
    const cur = roomStateRef.current;
    if(!cur) return;
    const newState={
      ...cur,
      game,
      phase:"playing",
      board: game==="connect4"?emptyC4():game==="gomoku"?emptyGomoku():game==="tictactoe"?emptyTTT():null,
      currentPlayer:1,
      winner:null,
      bsOpponentReady:false,
      bsShots1: emptyBSGrid(), // shots fired by P1
      bsShots2: emptyBSGrid(), // shots fired by P2
    };
    channelRef.current?.publish("state",newState);
    setRoomState(newState);
    roomStateRef.current=newState;
    setWinCells([]);
    setShowConfetti(false);
    setRematchVotes({});
    setProposal(null);
    if(game==="battleship"){
      setBsPhase("place");
      setMyGrid(emptyBSGrid());
      setMyShips([]);
      setEnemyGrid(emptyBSGrid());
      setBsReady(false);
      setBsPlacing({shipIdx:0,horiz:true});
    }
    setScreen("game");
  },[]);

  // ── createRoom ────────────────────────────────────────────────────────────
  const createRoom=()=>{
    if(!username.trim()){setError("Enter a username");return;}
    const code=generateRoomCode();
    setRoomCode(code);
    const state={code,phase:"lobby",game:null,players:[{id:myId,name:username,avatar,color,score:0}],spectators:[],board:null,currentPlayer:1,winner:null};
    connectToRoom(code,state);
    setScreen("lobby");
    setError("");
  };

  // ── joinRoom ──────────────────────────────────────────────────────────────
  const joinRoom=()=>{
    if(!username.trim()){setError("Enter a username");return;}
    if(!joinCode.trim()){setError("Enter a room code");return;}
    const code=joinCode.toUpperCase();
    setRoomCode(code);
    setError("Connecting...");
    const ably=new Ably.Realtime({key:ABLY_KEY,clientId:myId});
    ablyRef.current=ably;
    ably.connection.once("connected",()=>{
      const ch=ably.channels.get(`gameroom-${code}`);
      channelRef.current=ch;
      ch.subscribe("chat",(msg)=>{setMessages(prev=>[...prev,msg.data]);play("chat");});
      ch.subscribe("rematch",(msg)=>{setRematchVotes(msg.data);});
      ch.subscribe("proposal",(msg)=>{setProposal(msg.data);});
      ch.subscribe("proposal-response",(msg)=>{
        if(msg.data.accepted) startGame(msg.data.game);
        else setProposal(null);
      });
      ch.subscribe("request-state",()=>{
        if(roomStateRef.current) ch.publish("state",roomStateRef.current);
      });
      ch.subscribe("bs-ready",()=>{
        setRoomState(prev=>{
          if(!prev)return prev;
          const updated={...prev,bsOpponentReady:true};
          roomStateRef.current=updated;
          return updated;
        });
      });
      let joined=false;
      ch.subscribe("state",(msg)=>{
        const latest=msg.data;
        if(!latest)return;
        if(!joined){
          joined=true;
          const me={id:myId,name:username,avatar,color,score:0};
          const alreadyIn=latest.players?.some(p=>p.id===myId);
          if(!alreadyIn){
            const updated=latest.players.length<2
              ?{...latest,players:[...latest.players,me]}
              :{...latest,spectators:[...(latest.spectators||[]),me]};
            ch.publish("state",updated);
            setRoomState(updated);
            roomStateRef.current=updated;
          } else {
            setRoomState(latest);
            roomStateRef.current=latest;
          }
          setError("");
          if(latest.phase==="playing") setScreen("game");
          else setScreen("lobby");
        } else {
          setRoomState(latest);
          roomStateRef.current=latest;
        }
      });
      setTimeout(()=>ch.publish("request-state",{from:myId}),300);
      setTimeout(()=>{if(!joined)setError("Room not found. Is the host connected?");},6000);
    });
  };

  // ── derived ───────────────────────────────────────────────────────────────
  const myPlayerIndex = roomState?.players?.findIndex(p=>p.id===myId);
  const myRole        = myPlayerIndex>=0?"player":"spectator";
  const isMyTurn      = roomState?.phase==="playing" && roomState?.currentPlayer-1===myPlayerIndex;
  const p1c           = roomState?.players?.[0]?.color||"#FF6B6B";
  const p2c           = roomState?.players?.[1]?.color||"#4ECDC4";
  const isWinCell     = (r,c)=>winCells.some(([wr,wc])=>wr===r&&wc===c);

  // ── go to game when phase changes ─────────────────────────────────────────
  useEffect(()=>{
    if(roomState?.phase==="playing"&&screen==="lobby") setScreen("game");
    if(roomState?.winner){setShowConfetti(true);play("win");}
  },[roomState?.phase,roomState?.winner]);

  // ── propose game ──────────────────────────────────────────────────────────
  const proposeGame=(gameId)=>{
    if(myRole!=="player")return;
    const prop={game:gameId,fromId:myId,fromName:username};
    channelRef.current?.publish("proposal",prop);
    setProposal({...prop,isMine:true});
  };

  const respondProposal=(accepted)=>{
    channelRef.current?.publish("proposal-response",{accepted,game:proposal?.game});
    if(accepted) startGame(proposal.game);
    else setProposal(null);
  };

  // ── Connect Four ──────────────────────────────────────────────────────────
  const dropC4=(col)=>{
    if(!isMyTurn||roomState?.winner)return;
    const board=roomState.board.map(r=>[...r]);
    let row=-1;
    for(let r=C4_ROWS-1;r>=0;r--){if(!board[r][col]){row=r;break;}}
    if(row===-1)return;
    board[row][col]=myPlayerIndex+1;
    play("drop");
    const won=checkC4Win(board,row,col,myPlayerIndex+1);
    const cells=won?getC4WinCells(board,row,col,myPlayerIndex+1):[];
    const isDraw=!won&&board[0].every(c=>c!==null);
    const players=roomState.players.map((p,i)=>won&&i===myPlayerIndex?{...p,score:p.score+1}:p);
    publishState({...roomState,board,currentPlayer:myPlayerIndex===0?2:1,winner:won?myPlayerIndex+1:(isDraw?"draw":null),phase:(won||isDraw)?"ended":"playing",players});
    if(won)setWinCells(cells);
  };

  // ── Gomoku ────────────────────────────────────────────────────────────────
  const placeGomoku=(row,col)=>{
    if(!isMyTurn||roomState?.winner||roomState.board[row][col])return;
    const board=roomState.board.map(r=>[...r]);
    board[row][col]=myPlayerIndex+1;
    play("drop");
    const won=checkGomokuWin(board,row,col,myPlayerIndex+1);
    const cells=won?getGomokuWinCells(board,row,col,myPlayerIndex+1):[];
    const isDraw=!won&&board.every(r=>r.every(c=>c!==null));
    const players=roomState.players.map((p,i)=>won&&i===myPlayerIndex?{...p,score:p.score+1}:p);
    publishState({...roomState,board,currentPlayer:myPlayerIndex===0?2:1,winner:won?myPlayerIndex+1:(isDraw?"draw":null),phase:(won||isDraw)?"ended":"playing",players});
    if(won)setWinCells(cells);
  };

  // ── Tic Tac Toe ───────────────────────────────────────────────────────────
  const placeTTT=(idx)=>{
    if(!isMyTurn||roomState?.winner||roomState.board[idx])return;
    const board=[...roomState.board];
    board[idx]=myPlayerIndex+1;
    play("drop");
    const winLine=checkTTTWin(board,myPlayerIndex+1);
    const isDraw=!winLine&&board.every(c=>c!==null);
    const players=roomState.players.map((p,i)=>winLine&&i===myPlayerIndex?{...p,score:p.score+1}:p);
    publishState({...roomState,board,currentPlayer:myPlayerIndex===0?2:1,winner:winLine?myPlayerIndex+1:(isDraw?"draw":null),phase:(winLine||isDraw)?"ended":"playing",players});
    if(winLine)setWinCells(winLine.map(i=>[Math.floor(i/3),i%3]));
  };

  // ── Battleship ────────────────────────────────────────────────────────────
  const bsAutoPlace=()=>{
    const {grid,ships}=placeShipsRandom();
    setMyGrid(grid);
    setMyShips(ships);
    setBsPlacing(null);
  };
  const bsConfirmReady=()=>{
    channelRef.current?.publish("bs-ready",{playerId:myId});
    setBsReady(true);
    setBsPhase("wait");
  };
  useEffect(()=>{
    if(bsPhase==="wait"&&roomState?.bsOpponentReady) setBsPhase("battle");
  },[bsPhase,roomState?.bsOpponentReady]);

  const bsFireShot=(row,col)=>{
    if(!isMyTurn||roomState?.winner)return;
    const shotsKey=myPlayerIndex===0?"bsShots1":"bsShots2";
    const shots=roomState[shotsKey].map(r=>[...r]);
    if(shots[row][col]!==0)return;
    // We can't directly see enemy ships — opponent's ship grid shared via state
    const enemyShipsKey=myPlayerIndex===0?"bsShips2":"bsShips1";
    const enemyShipGrid=roomState[enemyShipsKey]||emptyBSGrid();
    const hit=enemyShipGrid[row][col]===1;
    shots[row][col]=hit?2:1; // 1=miss 2=hit
    play(hit?"hit":"miss");
    setEnemyGrid(shots);

    // Check if all enemy ships sunk
    let totalShipCells=0,hitCells=0;
    for(let r=0;r<BS_SIZE;r++)for(let c=0;c<BS_SIZE;c++){if(enemyShipGrid[r][c]===1)totalShipCells++;if(shots[r][c]===2)hitCells++;}
    const won=hitCells>=totalShipCells;
    const players=roomState.players.map((p,i)=>won&&i===myPlayerIndex?{...p,score:p.score+1}:p);
    publishState({...roomState,[shotsKey]:shots,currentPlayer:myPlayerIndex===0?2:1,winner:won?myPlayerIndex+1:null,phase:won?"ended":"playing",players});
  };

  const bsShareMyGrid=()=>{
    // Share my ship grid so opponent can check hits
    const shipsKey=myPlayerIndex===0?"bsShips1":"bsShips2";
    const cur=roomStateRef.current;
    const updated={...cur,[shipsKey]:myGrid};
    publishState(updated);
    bsConfirmReady();
  };

  // ── Chat ──────────────────────────────────────────────────────────────────
  const sendChat=()=>{
    if(!chatInput.trim())return;
    const msg={id:Date.now(),sender:username,avatar,color,text:chatInput.trim(),time:new Date().toLocaleTimeString([],{hour:"2-digit",minute:"2-digit"})};
    // Only publish — the subscription handler adds it for ALL clients including sender
    channelRef.current?.publish("chat",msg);
    setChatInput("");
  };

  // ── Rematch ───────────────────────────────────────────────────────────────
  const voteRematch=()=>{
    const votes={...rematchVotes,[myId]:true};
    channelRef.current?.publish("rematch",votes);
    setRematchVotes(votes);
    const playerIds=roomState.players.map(p=>p.id);
    if(playerIds.every(id=>votes[id])){
      const game=roomState.game;
      const newState={...roomState,phase:"playing",board:game==="connect4"?emptyC4():game==="gomoku"?emptyGomoku():game==="tictactoe"?emptyTTT():null,currentPlayer:1,winner:null,bsOpponentReady:false,bsShots1:emptyBSGrid(),bsShots2:emptyBSGrid()};
      publishState(newState);
      setWinCells([]);setShowConfetti(false);setRematchVotes({});
      if(game==="battleship"){setBsPhase("place");setMyGrid(emptyBSGrid());setMyShips([]);setEnemyGrid(emptyBSGrid());setBsReady(false);setBsPlacing({shipIdx:0,horiz:true});}
    }
  };

  // ══════════════════════════════════════════════════════════════════════════
  // RENDER SETUP
  // ══════════════════════════════════════════════════════════════════════════
  if(screen==="setup") return(
    <div style={{minHeight:"100vh",width:"100vw",background:"#0d0d1a",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Courier New',monospace"}}>
      <style>{CSS}</style>
      <div style={{animation:"slideIn 0.5s ease",maxWidth:480,width:"100%",padding:20,margin:"0 auto"}}>
        <div style={{textAlign:"center",marginBottom:28}}>
          <div style={{fontSize:52,animation:"float 3s ease-in-out infinite"}}>🎮</div>
          <h1 style={{color:"#a78bfa",fontSize:30,margin:"6px 0 2px",animation:"glow 2s ease-in-out infinite",letterSpacing:3}}>DUEL ARENA</h1>
          <p style={{color:"#555",fontSize:12,letterSpacing:2}}>4 GAMES · REAL MULTIPLAYER</p>
        </div>
        <div style={{background:"#111125",borderRadius:16,padding:24,border:"1px solid #2a2a4a"}}>
          <label style={{color:"#888",fontSize:11,letterSpacing:2,display:"block",marginBottom:6}}>USERNAME</label>
          <input className="inp" placeholder="Enter your name..." value={username} onChange={e=>setUsername(e.target.value)} onKeyDown={e=>e.key==="Enter"&&createRoom()} style={{marginBottom:16}}/>
          <label style={{color:"#888",fontSize:11,letterSpacing:2,display:"block",marginBottom:8}}>AVATAR</label>
          <div style={{display:"flex",flexWrap:"wrap",gap:6,marginBottom:16}}>
            {AVATARS.map(a=><button key={a} className={`avatar-btn${avatar===a?" sel":""}`} onClick={()=>setAvatar(a)}>{a}</button>)}
          </div>
          <label style={{color:"#888",fontSize:11,letterSpacing:2,display:"block",marginBottom:8}}>COLOR</label>
          <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:24}}>
            {COLORS.map(c=><div key={c} className={`cdot${color===c?" sel":""}`} style={{background:c}} onClick={()=>setColor(c)}/>)}
          </div>
          {error&&<div style={{color:"#f87171",fontSize:12,marginBottom:10,textAlign:"center"}}>{error}</div>}
          <button className="btn" style={{width:"100%",marginBottom:8}} onClick={createRoom}>CREATE ROOM</button>
          <div style={{display:"flex",gap:8}}>
            <input className="inp" placeholder="Room code..." value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase())} style={{maxWidth:130}} onKeyDown={e=>e.key==="Enter"&&joinRoom()}/>
            <button className="btn" style={{flex:1}} onClick={joinRoom}>JOIN ROOM</button>
          </div>
        </div>
      </div>
    </div>
  );

  // ══════════════════════════════════════════════════════════════════════════
  // RENDER LOBBY
  // ══════════════════════════════════════════════════════════════════════════
  if(screen==="lobby") return(
    <div style={{minHeight:"100vh",width:"100vw",background:"#0d0d1a",display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'Courier New',monospace",padding:20}}>
      <style>{CSS}</style>
      <div style={{maxWidth:640,width:"100%",animation:"slideIn 0.4s ease"}}>
        <div style={{textAlign:"center",marginBottom:24}}>
          <h1 style={{color:"#a78bfa",fontSize:26,margin:0,letterSpacing:3}}>DUEL ARENA</h1>
          <div style={{marginTop:10,display:"inline-block",background:"#1a1a2e",border:"1px solid #7c3aed",borderRadius:8,padding:"6px 18px"}}>
            <span style={{color:"#666",fontSize:11,letterSpacing:2}}>ROOM: </span>
            <span style={{color:"#a78bfa",fontSize:20,fontWeight:"bold",letterSpacing:4}}>{roomCode}</span>
          </div>
          <p style={{color:"#444",fontSize:11,letterSpacing:1,marginTop:6}}>Share this code with your opponent</p>
        </div>

        {/* Players */}
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:14,marginBottom:20}}>
          {[0,1].map(i=>{
            const p=roomState?.players?.[i];
            return(
              <div key={i} style={{background:"#111125",border:`2px solid ${p?p.color:"#2a2a4a"}`,borderRadius:12,padding:18,textAlign:"center",transition:"all 0.3s"}}>
                {p?(<>
                  <div style={{fontSize:34}}>{p.avatar}</div>
                  <div style={{color:"white",fontWeight:"bold",marginTop:4,fontSize:14}}>{p.name}</div>
                  <div style={{color:p.color,fontSize:11,marginTop:2}}>P{i+1} · {p.score} pts{p.id===myId?" · YOU":""}</div>
                </>):(<>
                  <div style={{fontSize:34,animation:"pulse 1.5s infinite"}}>⏳</div>
                  <div style={{color:"#333",marginTop:4,fontSize:12}}>Waiting for P{i+1}...</div>
                </>)}
              </div>
            );
          })}
        </div>

        {/* Proposal banner */}
        {proposal&&!proposal.isMine&&(
          <div style={{background:"#1a1400",border:"2px solid #f59e0b",borderRadius:12,padding:16,marginBottom:16,textAlign:"center",animation:"fadeIn 0.3s ease"}}>
            <div style={{color:"#fbbf24",fontSize:13,marginBottom:10}}>
              ⚡ <strong>{proposal.fromName}</strong> wants to play <strong>{GAMES.find(g=>g.id===proposal.game)?.label}</strong>
            </div>
            <div style={{display:"flex",gap:10,justifyContent:"center"}}>
              <button className="btn btn-sm btn-green" onClick={()=>respondProposal(true)}>✓ Accept</button>
              <button className="btn btn-sm btn-red" onClick={()=>respondProposal(false)}>✗ Decline</button>
            </div>
          </div>
        )}
        {proposal?.isMine&&(
          <div style={{background:"#0f1a0f",border:"1px solid #166534",borderRadius:10,padding:12,marginBottom:16,textAlign:"center",color:"#4ade80",fontSize:12,animation:"pulse 1.5s infinite"}}>
            ⏳ Waiting for opponent to accept <strong>{GAMES.find(g=>g.id===proposal.game)?.label}</strong>...
          </div>
        )}

        {/* Game selection */}
        {roomState?.players?.length===2&&(
          <>
            <p style={{color:"#555",textAlign:"center",fontSize:11,letterSpacing:2,marginBottom:12}}>
              {myRole==="player"?"CHOOSE A GAME TO PROPOSE":"GAMES"}
            </p>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
              {GAMES.map(g=>(
                <div key={g.id} className={`game-card${proposal?.game===g.id?" proposed":""}`}
                  onClick={()=>myRole==="player"&&proposeGame(g.id)}>
                  <div style={{fontSize:36}}>{g.emoji}</div>
                  <div style={{color:"white",fontWeight:"bold",marginTop:8,fontSize:13,letterSpacing:1}}>{g.label}</div>
                  <div style={{color:"#555",fontSize:10,marginTop:4}}>{g.desc}</div>
                  {proposal?.game===g.id&&<div style={{position:"absolute",top:8,right:10,color:"#f59e0b",fontSize:11}}>PROPOSED</div>}
                </div>
              ))}
            </div>
          </>
        )}

        {roomState?.players?.length<2&&(
          <p style={{color:"#444",textAlign:"center",fontSize:12,letterSpacing:1,animation:"pulse 1.5s infinite",marginTop:16}}>Waiting for opponent to join...</p>
        )}
        {myRole==="spectator"&&<p style={{color:"#555",textAlign:"center",fontSize:12,marginTop:12}}>👁 Spectating</p>}
      </div>
    </div>
  );

  // ══════════════════════════════════════════════════════════════════════════
  // RENDER GAME
  // ══════════════════════════════════════════════════════════════════════════
  if(screen==="game"&&roomState){
    const winner=roomState.winner;
    const winnerPlayer=winner&&winner!=="draw"?roomState.players[winner-1]:null;

    return(
      <div style={{minHeight:"100vh",width:"100vw",background:"#0d0d1a",fontFamily:"'Courier New',monospace",display:"flex",flexDirection:"column"}}>
        {showConfetti&&<Confetti/>}
        <style>{CSS}</style>

        {/* Header */}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",padding:"8px 12px",borderBottom:"1px solid #1e1e3a",background:"#0a0a16",flexShrink:0,flexWrap:"wrap",gap:6}}>
          <div style={{color:"#a78bfa",letterSpacing:3,fontSize:14,fontWeight:"bold"}}>DUEL ARENA</div>
          <div style={{display:"flex",gap:8,alignItems:"center"}}>
            <span style={{background:"#1a1a2e",border:"1px solid #2a2a4a",color:"#666",padding:"3px 10px",borderRadius:6,fontSize:11,letterSpacing:2}}>{roomCode}</span>
            <span style={{color:"#444",fontSize:11}}>{GAMES.find(g=>g.id===roomState.game)?.emoji} {GAMES.find(g=>g.id===roomState.game)?.label}</span>
          </div>
          <div style={{display:"flex",gap:6,alignItems:"center"}}>
            {roomState.players.map((p,i)=>(
              <div key={p.id} style={{display:"flex",alignItems:"center",gap:5,background:roomState.currentPlayer===i+1?"#1a1a2e":"transparent",border:`1px solid ${roomState.currentPlayer===i+1?p.color:"transparent"}`,borderRadius:7,padding:"3px 8px",transition:"all 0.3s"}}>
                <span style={{fontSize:16}}>{p.avatar}</span>
                <span style={{color:p.color,fontSize:12,fontWeight:"bold"}}>{p.score}</span>
              </div>
            ))}
            <button className="btn btn-sm btn-ghost" onClick={()=>setScreen("lobby")} style={{marginLeft:4,padding:"4px 10px",fontSize:10}}>LOBBY</button>
            <button onClick={()=>setShowChat(v=>!v)} style={{background: showChat?"#1a1a3a":"#111125",border:`1px solid ${showChat?"#7c3aed":"#333"}`,color: showChat?"#a78bfa":"#555",padding:"4px 10px",borderRadius:6,fontFamily:"'Courier New',monospace",fontSize:10,cursor:"pointer",letterSpacing:1,marginLeft:2}}>
              {showChat?"✕ CHAT":"💬 CHAT"}
              {!showChat&&messages.length>0&&<span style={{marginLeft:4,background:"#7c3aed",color:"white",borderRadius:"50%",width:14,height:14,display:"inline-flex",alignItems:"center",justifyContent:"center",fontSize:9}}>{messages.length}</span>}
            </button>
          </div>
        </div>

        {/* Proposal banner in game */}
        {proposal&&!proposal.isMine&&(
          <div style={{background:"#1a1400",borderBottom:"2px solid #f59e0b",padding:"10px 18px",display:"flex",alignItems:"center",justifyContent:"center",gap:16}}>
            <span style={{color:"#fbbf24",fontSize:12}}>⚡ {proposal.fromName} wants to switch to <strong>{GAMES.find(g=>g.id===proposal.game)?.label}</strong></span>
            <button className="btn btn-sm btn-green" onClick={()=>respondProposal(true)}>✓ Accept</button>
            <button className="btn btn-sm btn-red" onClick={()=>respondProposal(false)}>✗ Decline</button>
          </div>
        )}

        <div style={{display:"flex",flex:1,overflow:"hidden",minHeight:0,flexDirection:"row"}}>
          {/* Main game area */}
          <div style={{flex:1,display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"flex-start",padding:12,gap:10,overflow:"auto",paddingTop:16}}>

            {/* Turn indicator */}
            {roomState.game!=="battleship"&&(
              <div style={{display:"flex",alignItems:"center",gap:10,background:"#111125",border:"1px solid #2a2a4a",borderRadius:10,padding:"8px 18px"}}>
                {winner?(
                  winner==="draw"
                    ?<span style={{color:"#888",letterSpacing:2}}>IT'S A DRAW!</span>
                    :<span style={{color:winnerPlayer.color,letterSpacing:2,animation:"winPulse 0.5s infinite"}}>{winnerPlayer.avatar} {winnerPlayer.name} WINS! 🎉</span>
                ):(
                  <>
                    <span style={{fontSize:18}}>{roomState.players[roomState.currentPlayer-1]?.avatar}</span>
                    <span style={{color:roomState.currentPlayer===1?p1c:p2c,letterSpacing:1,fontSize:13}}>
                      {isMyTurn?"YOUR TURN":`${roomState.players[roomState.currentPlayer-1]?.name}'S TURN`}
                    </span>
                    {isMyTurn&&<span style={{width:7,height:7,borderRadius:"50%",background:"#4ade80",display:"inline-block",animation:"pulse 1s infinite"}}/>}
                  </>
                )}
              </div>
            )}

            {/* ── CONNECT FOUR ── */}
            {roomState.game==="connect4"&&(
              <div style={{background:"#1a1a8a",borderRadius:12,padding:8,boxShadow:"0 16px 50px rgba(0,0,150,0.4)",maxWidth:"100%",overflowX:"auto"}}>
                <div style={{display:"flex",gap:3,marginBottom:3}}>
                  {Array(C4_COLS).fill(null).map((_,col)=>(
                    <div key={col} style={{width:44,textAlign:"center",cursor:isMyTurn&&!winner?"pointer":"default"}}
                      onMouseEnter={()=>isMyTurn&&!winner&&setHoveredCol(col)}
                      onMouseLeave={()=>setHoveredCol(null)}
                      onClick={()=>dropC4(col)}>
                      <span style={{color:isMyTurn&&hoveredCol===col&&!winner?(myPlayerIndex===0?p1c:p2c):"transparent",fontSize:12}}>▼</span>
                    </div>
                  ))}
                </div>
                {roomState.board.map((row,r)=>(
                  <div key={r} style={{display:"flex",gap:3,marginBottom:3}}>
                    {row.map((cell,c)=>{
                      const iw=isWinCell(r,c);
                      const cc=cell===1?p1c:cell===2?p2c:null;
                      return(
                        <div key={c} style={{width:44,height:44,borderRadius:"50%",background:"#0d1075",position:"relative",overflow:"hidden",cursor:isMyTurn&&!winner?"pointer":"default"}} onClick={()=>dropC4(c)}>
                          {cell&&<div style={{position:"absolute",inset:3,borderRadius:"50%",background:cc,boxShadow:`inset 0 -4px 8px rgba(0,0,0,0.4),0 0 ${iw?"18px":"6px"} ${cc}`,animation:iw?"winPulse 0.5s infinite":"dropIn 0.2s ease"}}/>}
                          {!cell&&isMyTurn&&!winner&&hoveredCol===c&&<div style={{position:"absolute",inset:3,borderRadius:"50%",background:myPlayerIndex===0?p1c:p2c,opacity:0.3}}/>}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            {/* ── GOMOKU ── */}
            {roomState.game==="gomoku"&&(
              <div style={{background:"#2a1800",borderRadius:12,padding:14,boxShadow:"0 16px 50px rgba(80,40,0,0.4)",overflow:"auto"}}>
                <div style={{position:"relative",display:"inline-block"}}>
                  <svg style={{position:"absolute",inset:0,pointerEvents:"none"}} width={GOMOKU_SIZE*28} height={GOMOKU_SIZE*28}>
                    {Array(GOMOKU_SIZE).fill(null).map((_,i)=>(
                      <g key={i}>
                        <line x1={14+i*28} y1={14} x2={14+i*28} y2={14+(GOMOKU_SIZE-1)*28} stroke="#5a3a00" strokeWidth="1"/>
                        <line x1={14} y1={14+i*28} x2={14+(GOMOKU_SIZE-1)*28} y2={14+i*28} stroke="#5a3a00" strokeWidth="1"/>
                      </g>
                    ))}
                    {[[3,3],[3,11],[7,7],[11,3],[11,11]].map(([r,c])=><circle key={`${r}${c}`} cx={14+c*28} cy={14+r*28} r={3} fill="#8a5a00"/>)}
                  </svg>
                  {roomState.board.map((row,r)=>(
                    <div key={r} style={{display:"flex"}}>
                      {row.map((cell,c)=>{
                        const iw=isWinCell(r,c);
                        const cc=cell===1?p1c:cell===2?p2c:null;
                        return(
                          <div key={c} style={{width:28,height:28,display:"flex",alignItems:"center",justifyContent:"center",cursor:isMyTurn&&!winner&&!cell?"pointer":"default",position:"relative"}} onClick={()=>placeGomoku(r,c)}>
                            {cell?<div style={{width:22,height:22,borderRadius:"50%",background:cell===1?"radial-gradient(circle at 35% 35%,#fff,#333)":"radial-gradient(circle at 35% 35%,#888,#111)",boxShadow:iw?`0 0 10px ${cc},0 2px 4px rgba(0,0,0,0.5)`:"0 2px 4px rgba(0,0,0,0.5)",border:iw?`2px solid ${cc}`:"none",animation:iw?"winPulse 0.5s infinite":"dropIn 0.15s ease"}}/>
                            :isMyTurn&&!winner?<div style={{width:18,height:18,borderRadius:"50%",background:myPlayerIndex===0?p1c:p2c,opacity:0,transition:"opacity 0.1s"}} onMouseEnter={e=>e.currentTarget.style.opacity="0.35"} onMouseLeave={e=>e.currentTarget.style.opacity="0"}/>:null}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* ── TIC TAC TOE ── */}
            {roomState.game==="tictactoe"&&(
              <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8,padding:8}}>
                {roomState.board.map((cell,idx)=>{
                  const iw=winCells.some(([r,c])=>r*3+c===idx);
                  const cc=cell===1?p1c:cell===2?p2c:null;
                  return(
                    <div key={idx} onClick={()=>placeTTT(idx)} style={{
                      width:"min(100px, 28vw)",height:"min(100px, 28vw)",background:"#111125",
                      border:`2px solid ${iw?cc:"#2a2a4a"}`,borderRadius:12,
                      display:"flex",alignItems:"center",justifyContent:"center",
                      fontSize:"min(44px, 12vw)",
                      cursor:isMyTurn&&!winner&&!cell?"pointer":"default",
                      boxShadow:iw?`0 0 20px ${cc}40`:"none",
                      animation:iw?"winPulse 0.5s infinite":"none",
                      transition:"all 0.15s",
                    }}>
                      {cell===1&&<span style={{color:p1c,animation:"dropIn 0.15s ease"}}>✕</span>}
                      {cell===2&&<span style={{color:p2c,animation:"dropIn 0.15s ease"}}>○</span>}
                    </div>
                  );
                })}
              </div>
            )}

            {/* ── BATTLESHIP ── */}
            {roomState.game==="battleship"&&(()=>{
              const myShipsKey=myPlayerIndex===0?"bsShips1":"bsShips2";
              const enemyShotsKey=myPlayerIndex===0?"bsShots2":"bsShots1";
              const myShotsKey=myPlayerIndex===0?"bsShots1":"bsShots2";
              const enemyShots=roomState[enemyShotsKey]||emptyBSGrid();
              const myShots=roomState[myShotsKey]||emptyBSGrid();

              if(bsPhase==="place"||bsPhase==="wait") return(
                <div style={{textAlign:"center"}}>
                  <div style={{color:"#a78bfa",fontSize:14,letterSpacing:2,marginBottom:12}}>
                    {bsPhase==="place"?"PLACE YOUR SHIPS":"WAITING FOR OPPONENT..."}
                  </div>
                  {bsPhase==="place"&&(
                    <>
                      <div style={{marginBottom:12,color:"#666",fontSize:12}}>
                        {myShips.length===0?"Click 'Auto Place' to randomly arrange your fleet":"Ships placed! Confirm when ready."}
                      </div>
                      {/* My grid preview */}
                      <div style={{display:"inline-block",background:"#0a1628",borderRadius:10,padding:10,marginBottom:14}}>
                        {myGrid.map((row,r)=>(
                          <div key={r} style={{display:"flex"}}>
                            {row.map((cell,c)=>(
                              <div key={c} className="bs-cell" style={{background:cell===1?"#1e4080":cell===2?"#7f1d1d":cell===3?"rgba(255,255,255,0.05)":"transparent",fontSize:12}}>
                                {cell===2?"💥":cell===1?"🚢":""}
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                      <div style={{display:"flex",gap:10,justifyContent:"center"}}>
                        <button className="btn btn-sm" onClick={bsAutoPlace}>🎲 Auto Place</button>
                        {myShips.length>0&&<button className="btn btn-sm btn-green" onClick={bsShareMyGrid}>✓ Ready!</button>}
                      </div>
                    </>
                  )}
                  {bsPhase==="wait"&&<div style={{color:"#4ade80",fontSize:13,animation:"pulse 1.5s infinite"}}>✓ You're ready! Waiting for opponent...</div>}
                </div>
              );

              // Battle phase
              return(
                <div style={{display:"flex",gap:24,flexWrap:"wrap",justifyContent:"center"}}>
                  {/* Enemy grid (attack here) */}
                  <div>
                    <div style={{color:isMyTurn?"#4ade80":"#555",fontSize:11,letterSpacing:2,marginBottom:8,textAlign:"center"}}>
                      {isMyTurn?"🎯 ATTACK":"ENEMY WATERS"}
                    </div>
                    <div style={{display:"inline-block",background:"#0a1628",borderRadius:10,padding:8,border:`1px solid ${isMyTurn?"#4ade80":"#1e3a5f"}`}}>
                      {emptyBSGrid().map((row,r)=>(
                        <div key={r} style={{display:"flex"}}>
                          {row.map((_,c)=>{
                            const shot=myShots[r]?.[c]||0;
                            return(
                              <div key={c} className="bs-cell"
                                style={{background:shot===2?"#7f1d1d":shot===1?"#1e3a5f":"transparent",cursor:isMyTurn&&!winner&&shot===0?"crosshair":"default"}}
                                onClick={()=>isMyTurn&&!winner&&shot===0&&bsFireShot(r,c)}>
                                {shot===2?"💥":shot===1?"○":""}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                  {/* My grid (showing enemy hits) */}
                  <div>
                    <div style={{color:"#555",fontSize:11,letterSpacing:2,marginBottom:8,textAlign:"center"}}>MY FLEET</div>
                    <div style={{display:"inline-block",background:"#0a1628",borderRadius:10,padding:8,border:"1px solid #1e3a5f"}}>
                      {myGrid.map((row,r)=>(
                        <div key={r} style={{display:"flex"}}>
                          {row.map((cell,c)=>{
                            const hit=enemyShots[r]?.[c]||0;
                            return(
                              <div key={c} className="bs-cell" style={{background:hit===2?"#7f1d1d":hit===1?"#1e3a5f":cell===1?"#1e4080":"transparent"}}>
                                {hit===2?"💥":hit===1?"○":cell===1?"🚢":""}
                              </div>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Win / Rematch / Switch game */}
            {winner&&(
              <div style={{display:"flex",gap:10,flexWrap:"wrap",justifyContent:"center",animation:"slideRight 0.4s ease"}}>
                {myRole==="player"&&<button className={`btn btn-sm${rematchVotes[myId]?" btn-ghost":""}`} onClick={voteRematch}>{rematchVotes[myId]?"✓ VOTED":"🔄 REMATCH"}</button>}
                {myRole==="player"&&GAMES.filter(g=>g.id!==roomState.game).map(g=>(
                  <button key={g.id} className="btn btn-sm btn-ghost" onClick={()=>proposeGame(g.id)}>{g.emoji} {g.label}</button>
                ))}
              </div>
            )}
            {winner&&Object.keys(rematchVotes).length>0&&(
              <div style={{color:"#555",fontSize:11,letterSpacing:1}}>{Object.keys(rematchVotes).length}/{roomState.players.length} voted rematch</div>
            )}
            {myRole==="spectator"&&<div style={{color:"#444",fontSize:11,letterSpacing:2}}>👁 SPECTATING</div>}

            {/* In-game propose switch */}
            {!winner&&myRole==="player"&&(
              <div style={{display:"flex",gap:8,alignItems:"center",flexWrap:"wrap",justifyContent:"center"}}>
                <span style={{color:"#333",fontSize:10,letterSpacing:1}}>SWITCH:</span>
                {GAMES.filter(g=>g.id!==roomState.game).map(g=>(
                  <button key={g.id} className="btn btn-sm btn-ghost" style={{fontSize:10,padding:"4px 10px"}} onClick={()=>proposeGame(g.id)}>{g.emoji} {g.label}</button>
                ))}
              </div>
            )}
          </div>

          {/* Sidebar — collapsible, mobile-aware */}
          <div className="sidebar-desktop" style={{
            width: showChat ? 260 : 0,
            minWidth: showChat ? 260 : 0,
            borderLeft: showChat ? "1px solid #1e1e3a" : "none",
            display:"flex", flexDirection:"column",
            background:"#0a0a16", flexShrink:0,
            overflow:"hidden",
            transition:"width 0.25s ease, min-width 0.25s ease",
            position:"relative",
          }}>
            {showChat && (<>
              {/* Scoreboard */}
              <div style={{padding:14,borderBottom:"1px solid #1e1e3a",flexShrink:0}}>
                <div style={{color:"#444",fontSize:10,letterSpacing:2,marginBottom:10}}>SCOREBOARD</div>
                {roomState.players.map((p,i)=>(
                  <div key={p.id} style={{display:"flex",alignItems:"center",gap:8,marginBottom:8,padding:"7px 9px",background:"#111125",borderRadius:8,border:`1px solid ${p.color}25`}}>
                    <span style={{fontSize:18}}>{p.avatar}</span>
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{color:p.color,fontSize:11,fontWeight:"bold",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{p.name}{p.id===myId?" · YOU":""}</div>
                      <div style={{color:"#444",fontSize:10}}>P{i+1}</div>
                    </div>
                    <div style={{color:p.color,fontSize:18,fontWeight:"bold",flexShrink:0}}>{p.score}</div>
                  </div>
                ))}
              </div>
              {/* Chat */}
              <div style={{flex:1,display:"flex",flexDirection:"column",minHeight:0}}>
                <div style={{padding:"10px 14px 6px",color:"#444",fontSize:10,letterSpacing:2,flexShrink:0}}>LIVE CHAT</div>
                <div style={{flex:1,overflowY:"auto",padding:"0 10px",minHeight:0}}>
                  {messages.length===0&&<div style={{color:"#222",fontSize:11,textAlign:"center",marginTop:16}}>No messages yet...</div>}
                  {messages.map(m=>(
                    <div key={m.id} style={{marginBottom:8,animation:"slideRight 0.2s ease"}}>
                      <div style={{display:"flex",alignItems:"center",gap:5,marginBottom:1}}>
                        <span style={{fontSize:12}}>{m.avatar}</span>
                        <span style={{color:m.color,fontSize:10,fontWeight:"bold"}}>{m.sender}</span>
                        <span style={{color:"#222",fontSize:9,marginLeft:"auto"}}>{m.time}</span>
                      </div>
                      <div style={{color:"#aaa",fontSize:12,paddingLeft:18,lineHeight:1.4,wordBreak:"break-word"}}>{m.text}</div>
                    </div>
                  ))}
                  <div ref={chatEndRef}/>
                </div>
                <div style={{padding:10,borderTop:"1px solid #1e1e3a",display:"flex",gap:6,flexShrink:0}}>
                  <input
                    value={chatInput}
                    onChange={e=>setChatInput(e.target.value)}
                    onKeyDown={e=>e.key==="Enter"&&sendChat()}
                    placeholder="Say something..."
                    style={{flex:1,background:"#111125",border:"1px solid #2a2a4a",color:"#e0e0ff",padding:"7px 9px",borderRadius:6,fontFamily:"'Courier New',monospace",fontSize:11,outline:"none",minWidth:0}}
                  />
                  <button onClick={sendChat} style={{background:"#7c3aed",border:"none",color:"white",width:30,borderRadius:6,cursor:"pointer",fontSize:14,flexShrink:0}}>↑</button>
                </div>
              </div>
            </>)}
          </div>
        </div>

        {/* Mobile chat FAB */}
        <button className="chat-fab" onClick={()=>setShowChat(v=>!v)}>
          {showChat?"✕":"💬"}
          {!showChat&&messages.length>0&&<span style={{position:"absolute",top:6,right:6,background:"#f87171",borderRadius:"50%",width:12,height:12,fontSize:8,display:"flex",alignItems:"center",justifyContent:"center"}}>{messages.length>9?"9+":messages.length}</span>}
        </button>

        {/* Mobile chat bottom sheet */}
        {showChat&&(
          <div className="chat-overlay" style={{display:"none"}} onClick={e=>{if(e.target===e.currentTarget)setShowChat(false)}}>
            <div className="chat-sheet">
              <div style={{padding:"12px 16px",borderBottom:"1px solid #1e1e3a",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <span style={{color:"#888",fontSize:11,letterSpacing:2}}>LIVE CHAT</span>
                <button onClick={()=>setShowChat(false)} style={{background:"none",border:"none",color:"#555",fontSize:18,cursor:"pointer"}}>✕</button>
              </div>
              <div style={{flex:1,overflowY:"auto",padding:"8px 12px",minHeight:0}}>
                {messages.map(m=>(
                  <div key={m.id} style={{marginBottom:8}}>
                    <div style={{display:"flex",gap:5,marginBottom:1}}>
                      <span style={{fontSize:12}}>{m.avatar}</span>
                      <span style={{color:m.color,fontSize:10,fontWeight:"bold"}}>{m.sender}</span>
                      <span style={{color:"#333",fontSize:9,marginLeft:"auto"}}>{m.time}</span>
                    </div>
                    <div style={{color:"#aaa",fontSize:12,paddingLeft:18,wordBreak:"break-word"}}>{m.text}</div>
                  </div>
                ))}
                <div ref={chatEndRef}/>
              </div>
              <div style={{padding:10,borderTop:"1px solid #1e1e3a",display:"flex",gap:6}}>
                <input value={chatInput} onChange={e=>setChatInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&sendChat()} placeholder="Say something..." style={{flex:1,background:"#111125",border:"1px solid #2a2a4a",color:"#e0e0ff",padding:"8px 10px",borderRadius:6,fontFamily:"'Courier New',monospace",fontSize:12,outline:"none"}}/>
                <button onClick={sendChat} style={{background:"#7c3aed",border:"none",color:"white",width:36,borderRadius:6,cursor:"pointer",fontSize:16}}>↑</button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  return <div style={{color:"white",padding:40,fontFamily:"monospace"}}>Loading...</div>;
}