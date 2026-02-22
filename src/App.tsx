/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { 
  Wallet, 
  ArrowUpRight, 
  ArrowDownLeft, 
  History, 
  Users, 
  ShieldCheck, 
  Send, 
  Store, 
  CreditCard, 
  Plus, 
  X, 
  AlertTriangle,
  Terminal,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

type User = {
  id: number;
  username: string;
  balance: number;
};

type Transaction = {
  id: number;
  sender_id: number;
  receiver_id: number;
  amount: number;
  note: string;
  timestamp: string;
  sender_name: string;
  receiver_name: string;
};

type Shop = {
  id: number;
  owner_id: number;
  name: string;
  description: string;
  price: number;
  owner_name: string;
};

type Card = {
  id: number;
  card_number: string;
  currency: string;
  balance: number;
};

export default function App() {
  const [view, setView] = useState<'landing' | 'terminal'>('landing');
  const [user, setUser] = useState<User | null>(null);
  const [usernameInput, setUsernameInput] = useState('');
  const [users, setUsers] = useState<{ id: number; username: string }[]>([]);
  const [ledger, setLedger] = useState<Transaction[]>([]);
  const [shops, setShops] = useState<Shop[]>([]);
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(false);
  
  // ... rest of the state ...
  const [receiverId, setReceiverId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [note, setNote] = useState('');
  const [showConfirm, setShowConfirm] = useState(false);

  const [showShopForm, setShowShopForm] = useState(false);
  const [shopName, setShopName] = useState('');
  const [shopDesc, setShopDesc] = useState('');
  const [shopPrice, setShopPrice] = useState('');

  const [showCardForm, setShowCardForm] = useState(false);
  const [cardCurrency, setCardCurrency] = useState('GYD');
  const [cardBalance, setCardBalance] = useState('0');

  const ws = useRef<WebSocket | null>(null);

  // ... useEffects and handlers ...
  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    ws.current = new WebSocket(`${protocol}//${window.location.host}`);

    ws.current.onmessage = (event) => {
      const data = JSON.parse(event.data);
      if (data.type === 'TRANSACTION' || data.type === 'PURCHASE') {
        fetchData();
      }
      if (data.type === 'NEW_USER' || data.type === 'SHOP_CREATED') {
        fetchUsers();
        fetchShops();
      }
    };

    return () => ws.current?.close();
  }, [user]);

  const fetchData = async () => {
    if (!user) return;
    const res = await fetch(`/api/account/${user.id}`);
    const data = await res.json();
    setUser(data.user);
    
    const ledgerRes = await fetch('/api/ledger');
    setLedger(await ledgerRes.json());

    const cardsRes = await fetch(`/api/cards/${user.id}`);
    setCards(await cardsRes.json());
  };

  const fetchUsers = async () => {
    const res = await fetch('/api/users');
    setUsers(await res.json());
  };

  const fetchShops = async () => {
    const res = await fetch('/api/shops');
    setShops(await res.json());
  };

  useEffect(() => {
    fetchUsers();
    fetchShops();
    const ledgerFetch = setInterval(async () => {
      try {
        const res = await fetch('/api/ledger');
        if (res.ok) setLedger(await res.json());
      } catch (e) {
        console.error("Failed to fetch ledger", e);
      }
    }, 5000);
    return () => clearInterval(ledgerFetch);
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usernameInput) return;
    setLoading(true);
    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: usernameInput }),
      });
      const data = await res.json();
      setUser(data);
      setView('terminal');
      fetchData();
    } finally {
      setLoading(false);
    }
  };

  const handleTransfer = async () => {
    if (!user || !receiverId || !amount) return;
    setLoading(true);
    try {
      const res = await fetch('/api/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          senderId: user.id,
          receiverId: parseInt(receiverId),
          amount: parseInt(amount),
          note
        }),
      });
      if (res.ok) {
        setAmount('');
        setNote('');
        setReceiverId('');
        setShowConfirm(false);
        fetchData();
      } else {
        const err = await res.json();
        alert(err.error);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleCreateShop = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    await fetch('/api/shops', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ownerId: user.id,
        name: shopName,
        description: shopDesc,
        price: parseInt(shopPrice)
      }),
    });
    setShopName('');
    setShopDesc('');
    setShopPrice('');
    setShowShopForm(false);
    fetchShops();
  };

  const handleBuy = async (shopId: number) => {
    if (!user) return;
    const res = await fetch('/api/shops/buy', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId: user.id, shopId }),
    });
    if (res.ok) {
      fetchData();
    } else {
      const err = await res.json();
      alert(err.error);
    }
  };

  const handleCreateCard = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    await fetch('/api/cards', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userId: user.id,
        currency: cardCurrency,
        balance: parseInt(cardBalance)
      }),
    });
    setCardCurrency('GYD');
    setCardBalance('0');
    setShowCardForm(false);
    fetchData();
  };

  if (view === 'landing') {
    return (
      <div className="min-h-screen bg-[#050505] text-white overflow-x-hidden">
        {/* Navigation */}
        <nav className="flex justify-between items-center p-6 md:px-12 border-b border-white/10">
          <div className="flex items-center gap-2">
            <ShieldCheck className="text-emerald-500" />
            <span className="font-bold tracking-tighter text-xl uppercase">Goyda Bank</span>
          </div>
          <div className="hidden md:flex gap-8 terminal-text">
            <a href="#features" className="hover:text-emerald-500 transition-colors">Features</a>
            <a href="#security" className="hover:text-emerald-500 transition-colors">Security</a>
            <a href="#stats" className="hover:text-emerald-500 transition-colors">Network</a>
          </div>
          <button 
            onClick={() => setView('terminal')}
            className="brutalist-button text-sm py-1.5"
          >
            Terminal Access
          </button>
        </nav>

        {/* Hero Section */}
        <main className="relative pt-20 pb-32 px-6 md:px-12">
          <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-16 items-center">
            <motion.div
              initial={{ opacity: 0, x: -50 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.8 }}
            >
              <h1 className="text-6xl md:text-8xl font-bold tracking-tighter uppercase leading-[0.85] mb-8">
                The Future of <br />
                <span className="text-emerald-500">Digital Sovereignty</span>
              </h1>
              <p className="text-xl opacity-60 mb-12 max-w-md font-light leading-relaxed">
                A brutalist financial ecosystem designed for the next generation of digital citizens. Secure, transparent, and entirely autonomous.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <button 
                  onClick={() => setView('terminal')}
                  className="brutalist-button text-lg px-8 py-4 flex items-center justify-center gap-3"
                >
                  Enter Terminal <ArrowUpRight />
                </button>
                <div className="flex items-center gap-4 px-6 py-4 brutalist-border">
                  <Activity className="text-emerald-500 animate-pulse" />
                  <div className="text-left">
                    <p className="terminal-text">Network Status</p>
                    <p className="font-bold">100% OPERATIONAL</p>
                  </div>
                </div>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 1, delay: 0.2 }}
              className="relative"
            >
              <div className="aspect-square bg-emerald-500/10 brutalist-border p-8 flex items-center justify-center relative overflow-hidden">
                <div className="absolute inset-0 opacity-20 pointer-events-none">
                  <div className="absolute top-0 left-0 w-full h-full bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-emerald-500/20 via-transparent to-transparent" />
                  <div className="grid grid-cols-10 grid-rows-10 w-full h-full border border-emerald-500/10" />
                </div>
                <div className="z-10 text-center">
                  <div className="text-8xl font-bold mb-4 tabular-nums">1.2M</div>
                  <div className="terminal-text text-lg">GYD CIRCULATING</div>
                </div>
                {/* Floating elements */}
                <motion.div 
                  animate={{ y: [0, -20, 0] }}
                  transition={{ duration: 4, repeat: Infinity }}
                  className="absolute top-10 right-10 p-4 brutalist-card bg-black/80 backdrop-blur-md"
                >
                  <div className="flex items-center gap-2">
                    <ArrowUpRight className="text-emerald-500" size={16} />
                    <span className="font-bold">+12,400 GYD</span>
                  </div>
                </motion.div>
                <motion.div 
                  animate={{ y: [0, 20, 0] }}
                  transition={{ duration: 5, repeat: Infinity, delay: 1 }}
                  className="absolute bottom-10 left-10 p-4 brutalist-card bg-black/80 backdrop-blur-md"
                >
                  <div className="flex items-center gap-2">
                    <Users className="text-blue-400" size={16} />
                    <span className="font-bold">42 Nodes Active</span>
                  </div>
                </motion.div>
              </div>
            </motion.div>
          </div>
        </main>

        {/* Features Grid */}
        <section id="features" className="py-32 px-6 md:px-12 bg-white text-black">
          <div className="max-w-6xl mx-auto">
            <div className="mb-20">
              <h2 className="text-4xl md:text-6xl font-bold tracking-tighter uppercase mb-4">Engineered for Power</h2>
              <p className="text-xl opacity-60">No compromises. No limits. Just pure financial control.</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                { icon: <Activity />, title: "Real-time Ledger", desc: "Every transaction is broadcasted across the network in milliseconds using high-performance WebSockets." },
                { icon: <ShieldCheck />, title: "Hardened Security", desc: "Built on a persistent SQLite backbone with strict identity verification for every node." },
                { icon: <Store />, title: "Open Marketplace", desc: "Create your own storefronts, set your prices, and build your digital empire from within the terminal." },
                { icon: <CreditCard />, title: "Virtual Issuance", desc: "Generate multiple virtual cards with custom currencies and balances for diverse roleplay scenarios." },
                { icon: <Terminal />, title: "Brutalist UI", desc: "A high-contrast, distraction-free interface inspired by mission-critical aerospace control panels." },
                { icon: <Users />, title: "Social Economy", desc: "Connect with other nodes, exchange value, and participate in a living, breathing digital society." }
              ].map((f, i) => (
                <div key={i} className="p-8 border-2 border-black/10 hover:border-black transition-colors">
                  <div className="mb-6">{f.icon}</div>
                  <h3 className="text-2xl font-bold uppercase mb-4">{f.title}</h3>
                  <p className="opacity-60 leading-relaxed">{f.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="py-20 px-6 md:px-12 border-t border-white/10">
          <div className="max-w-6xl mx-auto flex flex-col md:flex-row justify-between items-start gap-12">
            <div>
              <div className="flex items-center gap-2 mb-6">
                <ShieldCheck className="text-emerald-500" />
                <span className="font-bold tracking-tighter text-xl uppercase">Goyda Bank</span>
              </div>
              <p className="terminal-text max-w-xs">
                The official financial terminal for the Goyda Social Simulation. All rights reserved.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-16">
              <div>
                <h4 className="font-bold uppercase mb-6">Network</h4>
                <ul className="space-y-4 terminal-text">
                  <li><a href="#" className="hover:text-emerald-500">Status</a></li>
                  <li><a href="#" className="hover:text-emerald-500">Nodes</a></li>
                  <li><a href="#" className="hover:text-emerald-500">Ledger</a></li>
                </ul>
              </div>
              <div>
                <h4 className="font-bold uppercase mb-6">Legal</h4>
                <ul className="space-y-4 terminal-text">
                  <li><a href="#" className="hover:text-emerald-500">Privacy</a></li>
                  <li><a href="#" className="hover:text-emerald-500">Terms</a></li>
                  <li><a href="#" className="hover:text-emerald-500">Rules</a></li>
                </ul>
              </div>
            </div>
          </div>
          <div className="max-w-6xl mx-auto mt-20 pt-8 border-t border-white/5 text-center">
            <p className="terminal-text text-[10px]">EST. 2026 // GOYDA BANKING CORP // ENCRYPTED CONNECTION</p>
          </div>
        </footer>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 bg-[#050505]">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md brutalist-card border-emerald-500/30"
        >
          <div className="flex justify-between items-start mb-8">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-emerald-500 text-black">
                <ShieldCheck size={32} />
              </div>
              <div>
                <h1 className="text-3xl font-bold tracking-tighter uppercase">Goyda Bank</h1>
                <p className="terminal-text">Mission Control Auth</p>
              </div>
            </div>
            <button onClick={() => setView('landing')} className="opacity-50 hover:opacity-100">
              <X size={20} />
            </button>
          </div>

          <form onSubmit={handleLogin} className="space-y-6">
            <div className="space-y-2">
              <label className="terminal-text">Node Identifier</label>
              <input 
                type="text" 
                value={usernameInput}
                onChange={(e) => setUsernameInput(e.target.value)}
                placeholder="ENTER USERNAME..."
                className="w-full brutalist-input text-xl"
                autoFocus
              />
            </div>
            <button 
              type="submit" 
              disabled={loading}
              className="w-full brutalist-button flex items-center justify-center gap-2"
            >
              {loading ? 'AUTHORIZING...' : 'INITIALIZE CONNECTION'}
              <ArrowUpRight size={20} />
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-white/10">
            <p className="text-[10px] font-mono opacity-30 leading-relaxed">
              SYSTEM STATUS: OPERATIONAL // ENCRYPTION: ACTIVE // 
              LIQUIDITY POOL: 1,000,000 GYD // 
              UNAUTHORIZED ACCESS IS LOGGED.
            </p>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen p-4 md:p-8 max-w-7xl mx-auto">
      {/* Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-12">
        <div className="flex items-center gap-4">
          <div className="p-2 bg-emerald-500 text-black">
            <Terminal size={24} />
          </div>
          <div>
            <h1 className="text-2xl font-bold uppercase tracking-tighter">Goyda Terminal</h1>
            <p className="terminal-text">Node: {user.username} // ID: {user.id.toString().padStart(4, '0')}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-6">
          <div className="text-right">
            <p className="terminal-text">Available Liquidity</p>
            <p className="text-4xl font-bold text-emerald-500 tabular-nums">
              {user.balance.toLocaleString()} <span className="text-xl opacity-50">GYD</span>
            </p>
          </div>
          <button 
            onClick={() => {
              setUser(null);
              setView('landing');
            }}
            className="p-3 brutalist-border hover:bg-red-500/20 hover:border-red-500 transition-all"
          >
            <X size={20} />
          </button>
        </div>
      </header>
      {/* ... rest of the terminal UI ... */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Actions & Cards */}
        <div className="lg:col-span-4 space-y-8">
          {/* Transfer Form */}
          <section className="brutalist-card border-emerald-500/20">
            <div className="flex items-center gap-2 mb-6">
              <Send size={18} className="text-emerald-500" />
              <h2 className="font-bold uppercase tracking-tight">Authorize Transfer</h2>
            </div>
            
            <div className="space-y-4">
              <div>
                <label className="terminal-text block mb-1">Recipient Node</label>
                <select 
                  value={receiverId}
                  onChange={(e) => setReceiverId(e.target.value)}
                  className="w-full brutalist-input"
                >
                  <option value="">SELECT RECIPIENT...</option>
                  {users.filter(u => u.id !== user.id).map(u => (
                    <option key={u.id} value={u.id}>{u.username}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="terminal-text block mb-1">Amount (GYD)</label>
                <input 
                  type="number"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full brutalist-input text-2xl font-bold"
                />
              </div>

              <div>
                <div className="flex justify-between items-end mb-1">
                  <label className="terminal-text">Transaction Note</label>
                  <span className={`text-[10px] font-mono ${note.length > 50 ? 'text-red-500' : 'opacity-50'}`}>
                    {note.length}/50
                  </span>
                </div>
                <input 
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value.slice(0, 50))}
                  placeholder="PURPOSE OF TRANSFER..."
                  className="w-full brutalist-input text-sm"
                />
              </div>

              <button 
                onClick={() => setShowConfirm(true)}
                disabled={!receiverId || !amount || parseInt(amount) <= 0 || parseInt(amount) > user.balance}
                className="w-full brutalist-button mt-4"
              >
                INITIATE TRANSFER
              </button>
            </div>
          </section>

          {/* Cards Section */}
          <section className="brutalist-card">
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-2">
                <CreditCard size={18} className="text-emerald-500" />
                <h2 className="font-bold uppercase tracking-tight">Virtual Cards</h2>
              </div>
              <button 
                onClick={() => setShowCardForm(true)}
                className="p-1 brutalist-border hover:bg-white hover:text-black"
              >
                <Plus size={16} />
              </button>
            </div>

            <div className="space-y-4">
              {cards.length === 0 && (
                <p className="terminal-text text-center py-4">No active cards found.</p>
              )}
              {cards.map(card => (
                <div key={card.id} className="p-4 border border-white/10 bg-black/50 relative overflow-hidden group">
                  <div className="absolute top-0 right-0 p-2 opacity-20 group-hover:opacity-100 transition-opacity">
                    <div className="w-8 h-5 bg-emerald-500/20 rounded-sm" />
                  </div>
                  <p className="font-mono text-lg tracking-[0.2em] mb-4">
                    **** **** **** {card.card_number.slice(-4)}
                  </p>
                  <div className="flex justify-between items-end">
                    <div>
                      <p className="terminal-text">Balance</p>
                      <p className="font-bold">{card.balance.toLocaleString()} {card.currency}</p>
                    </div>
                    <p className="terminal-text">EXP: 12/29</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Middle Column: Ledger */}
        <div className="lg:col-span-5 space-y-8">
          <section className="brutalist-card h-full flex flex-col">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <Activity size={18} className="text-emerald-500" />
                <h2 className="font-bold uppercase tracking-tight">Ledger Activity</h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                <span className="terminal-text">Live Feed</span>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-4 pr-2 custom-scrollbar">
              {ledger.map((tx) => {
                const isSender = tx.sender_id === user.id;
                return (
                  <motion.div 
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    key={tx.id} 
                    className="p-3 border-l-2 border-white/5 bg-white/5 hover:bg-white/10 transition-colors"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex items-center gap-2">
                        {isSender ? (
                          <ArrowUpRight size={14} className="text-red-400" />
                        ) : (
                          <ArrowDownLeft size={14} className="text-emerald-400" />
                        )}
                        <span className="font-bold text-sm uppercase">
                          {isSender ? `TO: ${tx.receiver_name}` : `FROM: ${tx.sender_name}`}
                        </span>
                      </div>
                      <span className="font-mono text-sm font-bold">
                        {isSender ? '-' : '+'}{tx.amount.toLocaleString()} <span className="text-[10px] opacity-50">GYD</span>
                      </span>
                    </div>
                    
                    {tx.note && (
                      <div className="mb-2">
                        <span className="inline-block px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] rounded-full border border-emerald-500/20">
                          {tx.note}
                        </span>
                      </div>
                    )}
                    
                    <p className="terminal-text text-[9px]">
                      {new Date(tx.timestamp).toLocaleString()} // TXID: {tx.id.toString().padStart(6, '0')}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Column: Shops & Rules */}
        <div className="lg:col-span-3 space-y-8">
          {/* Rules Section */}
          <section className="brutalist-card border-emerald-500/20">
            <div className="flex items-center gap-2 mb-6">
              <ShieldCheck size={18} className="text-emerald-500" />
              <h2 className="font-bold uppercase tracking-tight">Protocol Rules</h2>
            </div>
            <div className="space-y-3 terminal-text text-[10px] leading-relaxed">
              <p>01. ALL TRANSACTIONS ARE FINAL AND IRREVERSIBLE.</p>
              <p>02. NODES MUST MAINTAIN POSITIVE LIQUIDITY AT ALL TIMES.</p>
              <p>03. VIRTUAL CARDS ARE SUBJECT TO NETWORK FEE (0.0% CURRENTLY).</p>
              <p>04. SHOP OWNERS ARE RESPONSIBLE FOR PRODUCT DELIVERY.</p>
              <p>05. ATTEMPTING TO BREACH TERMINAL INTEGRITY WILL RESULT IN NODE QUARANTINE.</p>
            </div>
          </section>

          <section className="brutalist-card border-blue-500/20">
            <div className="flex justify-between items-center mb-6">
              <div className="flex items-center gap-2">
                <Store size={18} className="text-blue-400" />
                <h2 className="font-bold uppercase tracking-tight">Marketplace</h2>
              </div>
              <button 
                onClick={() => setShowShopForm(true)}
                className="p-1 brutalist-border hover:bg-blue-500 hover:text-black transition-colors"
              >
                <Plus size={16} />
              </button>
            </div>

            <div className="space-y-4">
              {shops.map(shop => (
                <div key={shop.id} className="p-4 border border-white/5 bg-black hover:border-blue-500/30 transition-all group">
                  <h3 className="font-bold uppercase text-sm mb-1 group-hover:text-blue-400 transition-colors">{shop.name}</h3>
                  <p className="text-xs opacity-50 mb-4 line-clamp-2">{shop.description}</p>
                  <div className="flex justify-between items-center">
                    <p className="font-mono font-bold text-blue-400">{shop.price} GYD</p>
                    <button 
                      onClick={() => handleBuy(shop.id)}
                      disabled={user.balance < shop.price || shop.owner_id === user.id}
                      className="text-[10px] font-bold uppercase px-2 py-1 bg-white text-black hover:bg-blue-400 transition-colors disabled:opacity-30"
                    >
                      {shop.owner_id === user.id ? 'OWNED' : 'PURCHASE'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Modals */}
      <AnimatePresence>
        {/* Confirmation Modal */}
        {showConfirm && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="w-full max-w-sm brutalist-card border-red-500/50"
            >
              <div className="flex items-center gap-3 mb-6 text-red-500">
                <AlertTriangle size={24} />
                <h2 className="text-xl font-bold uppercase">Confirm Transfer</h2>
              </div>
              
              <div className="space-y-4 mb-8">
                <div className="p-4 bg-white/5 border border-white/10">
                  <p className="terminal-text mb-2">You are sending</p>
                  <p className="text-3xl font-bold text-emerald-500">{amount} GYD</p>
                  <p className="terminal-text mt-4 mb-2">To Node</p>
                  <p className="text-xl font-bold uppercase">
                    {users.find(u => u.id === parseInt(receiverId))?.username}
                  </p>
                </div>
                <p className="text-xs opacity-50 italic">
                  This action is irreversible. Once authorized, funds will be immediately deducted from your node.
                </p>
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={() => setShowConfirm(false)}
                  className="flex-1 brutalist-border py-2 uppercase font-bold text-xs hover:bg-white/10"
                >
                  Abort
                </button>
                <button 
                  onClick={handleTransfer}
                  disabled={loading}
                  className="flex-1 brutalist-button bg-red-500 hover:bg-red-600"
                >
                  {loading ? 'PROCESSING...' : 'AUTHORIZE'}
                </button>
              </div>
            </motion.div>
          </div>
        )}

        {/* Shop Form Modal */}
        {showShopForm && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              className="w-full max-w-md brutalist-card"
            >
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-xl font-bold uppercase">Register New Shop</h2>
                <button onClick={() => setShowShopForm(false)} className="opacity-50 hover:opacity-100">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleCreateShop} className="space-y-6">
                <div>
                  <label className="terminal-text block mb-1">Shop Name</label>
                  <input 
                    type="text"
                    required
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    className="w-full brutalist-input"
                    placeholder="E.G. GOYDA ELECTRONICS"
                  />
                </div>
                <div>
                  <label className="terminal-text block mb-1">Description</label>
                  <textarea 
                    required
                    value={shopDesc}
                    onChange={(e) => setShopDesc(e.target.value)}
                    className="w-full brutalist-input h-24 resize-none"
                    placeholder="WHAT ARE YOU SELLING?"
                  />
                </div>
                <div>
                  <label className="terminal-text block mb-1">Price (GYD)</label>
                  <input 
                    type="number"
                    required
                    value={shopPrice}
                    onChange={(e) => setShopPrice(e.target.value)}
                    className="w-full brutalist-input"
                    placeholder="0"
                  />
                </div>
                <button type="submit" className="w-full brutalist-button">
                  REGISTER SHOP
                </button>
              </form>
            </motion.div>
          </div>
        )}

        {/* Card Form Modal */}
        {showCardForm && (
          <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <motion.div 
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              className="w-full max-w-md brutalist-card"
            >
              <div className="flex justify-between items-center mb-8">
                <h2 className="text-xl font-bold uppercase">Issue Virtual Card</h2>
                <button onClick={() => setShowCardForm(false)} className="opacity-50 hover:opacity-100">
                  <X size={20} />
                </button>
              </div>

              <form onSubmit={handleCreateCard} className="space-y-6">
                <div>
                  <label className="terminal-text block mb-1">Currency Code</label>
                  <input 
                    type="text"
                    required
                    value={cardCurrency}
                    onChange={(e) => setCardCurrency(e.target.value.toUpperCase())}
                    className="w-full brutalist-input"
                    placeholder="E.G. USD, EUR, GYD"
                  />
                </div>
                <div>
                  <label className="terminal-text block mb-1">Initial Dummy Balance</label>
                  <input 
                    type="number"
                    required
                    value={cardBalance}
                    onChange={(e) => setCardBalance(e.target.value)}
                    className="w-full brutalist-input"
                    placeholder="0"
                  />
                </div>
                <button type="submit" className="w-full brutalist-button">
                  ISSUE CARD
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Footer Status Bar */}
      <footer className="mt-12 pt-4 border-t border-white/10 flex flex-col md:flex-row justify-between items-center gap-4">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-emerald-500 rounded-full" />
            <span className="terminal-text">Network: GOYDA-NET-v4</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 bg-emerald-500 rounded-full" />
            <span className="terminal-text">Latency: 14ms</span>
          </div>
        </div>
        <p className="terminal-text">© 2026 GOYDA BANKING CORP // ALL TRANSACTIONS FINAL</p>
      </footer>
    </div>
  );
}
