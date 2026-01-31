
import React, { useState, useMemo, useEffect } from 'react';
import { dataStore } from '../services/dataStore';
import { 
  Users, Plus, Shield, MapPin, Search, Trash2, ArrowLeft, Briefcase, 
  Edit2, ChevronRight, TrendingUp, Target, Calculator, Calendar, Clock, 
  Banknote, CreditCard, Star, UserCheck, Phone, Info, StickyNote, ShieldCheck,
  User as UserIcon, Activity, UserPlus
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { format, parseISO } from 'date-fns';
import { LoanStatus } from '../types';

const Groups = () => {
  const [data, setData] = useState(dataStore.get());
  const [isAdding, setIsAdding] = useState(false);
  const [activeTab, setActiveTab] = useState<'list' | 'detail'>('list');
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [selectedNewMemberId, setSelectedNewMemberId] = useState('');
  
  const [form, setForm] = useState({ group_name: '', town_id: '', group_leader_id: '' });
  const navigate = useNavigate();

  // Sync state with data store updates
  useEffect(() => {
    setData(dataStore.get());
  }, [isAdding, activeTab]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      dataStore.addGroup(form);
      setData(dataStore.get());
      setIsAdding(false);
      setForm({ group_name: '', town_id: '', group_leader_id: '' });
    } catch (err: any) { alert(err.message); }
  };

  const handleAddMember = () => {
    if (!selectedGroupId || !selectedNewMemberId) return;
    dataStore.addMemberToGroup(selectedGroupId, selectedNewMemberId);
    setData(dataStore.get());
    setSelectedNewMemberId('');
  };

  const selectedGroup = useMemo(() => 
    data.groups.find(g => g.group_id === selectedGroupId), 
    [data.groups, selectedGroupId]
  );

  const groupMembers = useMemo(() => 
    data.borrowers.filter(b => b.group_id === selectedGroupId && b.status !== 'Deleted'), 
    [data.borrowers, selectedGroupId]
  );

  const groupLoans = useMemo(() => 
    data.loans.filter(l => l.group_id === selectedGroupId && l.loan_status !== LoanStatus.DELETED), 
    [data.loans, selectedGroupId]
  );
  
  const availableLeaders = useMemo(() => {
    if (!form.town_id) return [];
    return data.borrowers.filter(b => 
      b.status !== 'Deleted' && 
      b.group_id === null && 
      b.town_id === form.town_id
    );
  }, [data.borrowers, form.town_id]);

  const leaderBorrower = useMemo(() => {
    if (!selectedGroup) return null;
    return data.borrowers.find(b => b.borrower_id === selectedGroup.group_leader_id);
  }, [data.borrowers, selectedGroup]);

  const unassignedBorrowers = useMemo(() => 
    data.borrowers.filter(b => !b.group_id && b.status !== 'Deleted'), 
    [data.borrowers]
  );

  const filteredGroups = data.groups.filter(g => 
    g.status !== 'Deleted' && 
    g.group_name.toLowerCase().includes(search.toLowerCase())
  );

  const groupPerformance = useMemo(() => {
    if (!selectedGroupId || !selectedGroup) return null;
    
    let principalLent = 0;
    let interestExpected = 0;
    let principalCollected = 0;
    let interestCollected = 0;
    let cash = 0;
    let upi = 0;

    const loanIds = new Set(groupLoans.map(l => l.loan_id));

    groupLoans.forEach(l => {
      principalLent += Number(l.lending_amount || 0);
      interestExpected += Number(l.interest_amount || 0);
      l.schedule.forEach(e => {
        principalCollected += Number(e.paid_principal || 0);
        interestCollected += Number(e.paid_interest || 0);
      });
    });

    data.payments.filter(p => !p.is_deleted && loanIds.has(p.loan_id)).forEach(p => {
       p.mode_splits.forEach(s => {
          if (s.mode === 'Cash') cash += Number(s.amount || 0);
          else upi += Number(s.amount || 0);
       });
    });

    const totalAmountExpected = principalLent + interestExpected;
    const collectedTotal = principalCollected + interestCollected;

    return {
      principalLent, interestExpected, totalAmountExpected,
      principalCollected, interestCollected, collectedTotal,
      principalOutstanding: principalLent - principalCollected,
      interestOutstanding: interestExpected - interestCollected,
      totalOutstanding: totalAmountExpected - collectedTotal,
      cash, upi
    };
  }, [selectedGroupId, selectedGroup, groupLoans, data.payments]);

  if (activeTab === 'detail' && selectedGroup && groupPerformance) {
    const town = data.towns.find(t => t.town_id === selectedGroup.town_id);
    return (
      <div className="space-y-8 pb-10 animate-in fade-in duration-500">
        <button onClick={() => setActiveTab('list')} className="flex items-center gap-2 text-slate-400 font-bold text-xs uppercase hover:text-[#13747d] transition-colors">
          <ArrowLeft size={16} /> Back to Hub
        </button>
        
        <div className="grid grid-cols-12 gap-8">
           <div className="col-span-12 lg:col-span-8 space-y-8">
              {/* Group Hero Header */}
              <div className="glass-card p-10 rounded-[48px] border border-white relative overflow-hidden shadow-sm">
                 <div className="flex justify-between items-start mb-10 relative z-10">
                    <div>
                       <span className="px-3 py-1 bg-[#13747d]/10 text-[#13747d] rounded-full text-[10px] font-black uppercase tracking-widest mb-4 inline-block">Portfolio Group</span>
                       <h3 className="text-4xl font-black text-[#1a2e35] uppercase tracking-tight">{selectedGroup.group_name}</h3>
                       <p className="flex items-center gap-1.5 text-[11px] font-black text-slate-400 mt-2 uppercase tracking-widest">
                         <MapPin size={14} className="text-[#13747d]" /> {town?.town_name || 'Regional'} Center Hub
                       </p>
                    </div>
                    <div className="bg-emerald-50 px-5 py-2.5 rounded-2xl border border-emerald-100 text-emerald-600 flex items-center gap-2 text-[10px] font-black uppercase shadow-sm">
                      <Shield size={18} /> Verified Active
                    </div>
                 </div>
                 
                 <div className="grid grid-cols-2 md:grid-cols-4 gap-6 relative z-10">
                    <div className="p-5 bg-white/60 rounded-3xl border border-white shadow-sm">
                       <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Portfolio Count</p>
                       <p className="text-2xl font-black text-[#1a2e35]">{groupMembers.length} <span className="text-xs text-slate-300">Custodians</span></p>
                    </div>
                    <div className="p-5 bg-white/60 rounded-3xl border border-white shadow-sm">
                       <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Active Assets</p>
                       <p className="text-2xl font-black text-[#13747d]">{groupLoans.filter(l => l.loan_status !== LoanStatus.CLOSED).length}</p>
                    </div>
                    <div className="p-5 bg-emerald-50/50 rounded-3xl border border-emerald-100">
                       <p className="text-[10px] font-bold text-emerald-400 uppercase mb-1">Recovery Sum</p>
                       <p className="text-2xl font-black text-emerald-600">₹{groupPerformance.collectedTotal.toLocaleString()}</p>
                    </div>
                    <div className="p-5 bg-rose-50/50 rounded-3xl border border-rose-100">
                       <p className="text-[10px] font-bold text-rose-400 uppercase mb-1">Portfolio Exposure</p>
                       <p className="text-2xl font-black text-rose-500">₹{groupPerformance.totalOutstanding.toLocaleString()}</p>
                    </div>
                 </div>
                 <Users size={160} className="absolute right-[-2%] bottom-[-5%] opacity-[0.03] -rotate-12 pointer-events-none" />
              </div>

              {/* Leader Detailed Profile Card */}
              <div className="glass-card p-10 rounded-[48px] border border-[#13747d]/10 bg-gradient-to-br from-white/80 to-[#13747d]/5 relative overflow-hidden shadow-sm">
                 <div className="flex flex-col md:flex-row gap-8 items-start relative z-10">
                    <div className="w-24 h-24 rounded-[32px] bg-[#13747d] flex items-center justify-center text-white text-3xl font-black uppercase shadow-2xl">
                      {leaderBorrower?.full_name?.slice(0,2) || <UserIcon size={32}/>}
                    </div>
                    <div className="flex-1 space-y-6">
                       <div>
                          <div className="flex items-center gap-3 mb-1">
                             <h4 className="text-2xl font-black text-[#1a2e35] uppercase">{leaderBorrower?.full_name || 'Lead Not Found'}</h4>
                             <span className="bg-[#13747d] text-white px-3 py-1 rounded-full text-[8px] font-black uppercase tracking-widest">Lead Custodian</span>
                          </div>
                          <p className="text-xs font-bold text-slate-400 uppercase flex items-center gap-2">
                            <Phone size={14} className="text-[#13747d]"/> {leaderBorrower?.phone_number || 'N/A'}
                          </p>
                       </div>
                       
                       {leaderBorrower && (
                         <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <div className="space-y-1">
                               <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Registered Address</p>
                               <p className="text-xs font-bold text-slate-800 uppercase leading-relaxed">{leaderBorrower.address}</p>
                            </div>
                            <div className="flex gap-10">
                               <div className="space-y-1">
                                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Aadhaar Protocol</p>
                                  <p className="text-xs font-black text-[#1a2e35]">{leaderBorrower.aadhaar_number}</p>
                               </div>
                               <div className="space-y-1">
                                  <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Custodian Age</p>
                                  <p className="text-xs font-black text-[#1a2e35]">{leaderBorrower.age} Years</p>
                               </div>
                            </div>
                         </div>
                       )}
                    </div>
                 </div>
                 <ShieldCheck size={180} className="absolute right-[-5%] top-[-10%] opacity-[0.02] rotate-12 pointer-events-none" />
              </div>

              {/* Performance Metrics */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                 <div className="glass-card p-8 rounded-[32px] border border-white shadow-sm space-y-4">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-2"><TrendingUp size={14}/> Deployment Sum</p>
                    <div className="space-y-3">
                       <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-400">Principal Lent</span><span className="text-slate-900 font-black">₹{groupPerformance.principalLent.toLocaleString()}</span></div>
                       <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-400">Interest Expected</span><span className="text-slate-900 font-black">₹{groupPerformance.interestExpected.toLocaleString()}</span></div>
                       <div className="flex justify-between text-[11px] font-black border-t border-slate-50 pt-2"><span className="text-[#13747d] uppercase">Total Expected</span><span className="text-[#13747d]">₹{groupPerformance.totalAmountExpected.toLocaleString()}</span></div>
                    </div>
                 </div>
                 <div className="glass-card p-8 rounded-[32px] border border-white shadow-sm space-y-4">
                    <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest flex items-center gap-2"><Target size={14}/> Recovery Logic</p>
                    <div className="space-y-3">
                       <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-400">Principal Recov.</span><span className="text-slate-900 font-black">₹{groupPerformance.principalCollected.toLocaleString()}</span></div>
                       <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-400">Interest Recov.</span><span className="text-slate-900 font-black">₹{groupPerformance.interestCollected.toLocaleString()}</span></div>
                       <div className="flex justify-between text-[11px] font-black border-t border-emerald-50 pt-2"><span className="text-emerald-700 uppercase">Total Recov.</span><span className="text-emerald-700">₹{groupPerformance.collectedTotal.toLocaleString()}</span></div>
                    </div>
                 </div>
                 <div className="glass-card p-8 rounded-[32px] border border-white shadow-sm space-y-4">
                    <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest flex items-center gap-2"><Calculator size={14}/> Residual Gap</p>
                    <div className="space-y-3">
                       <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-400">Principal Gap</span><span className="text-slate-900 font-black">₹{groupPerformance.principalOutstanding.toLocaleString()}</span></div>
                       <div className="flex justify-between text-[11px] font-bold"><span className="text-slate-400">Interest Gap</span><span className="text-slate-900 font-black">₹{groupPerformance.interestOutstanding.toLocaleString()}</span></div>
                       <div className="flex justify-between text-[11px] font-black border-t border-rose-50 pt-2"><span className="text-rose-600 uppercase">Total Gap</span><span className="text-rose-600">₹{groupPerformance.totalOutstanding.toLocaleString()}</span></div>
                    </div>
                 </div>
              </div>

              {/* Group Inventory */}
              <div className="glass-card rounded-[48px] overflow-hidden border border-white shadow-sm">
                 <div className="p-10 border-b border-white flex justify-between items-center bg-white/40">
                    <h4 className="text-sm font-black text-[#1a2e35] uppercase tracking-widest flex items-center gap-3"><Activity size={20} className="text-[#13747d]"/> Deployment Inventory</h4>
                    <button onClick={() => navigate('/loans')} className="bg-[#13747d] text-white px-8 py-2.5 rounded-2xl text-[10px] font-black uppercase shadow-xl hover:scale-105 transition-all">Issue Loan</button>
                 </div>
                 <div className="divide-y divide-slate-100">
                    {groupLoans.map(loan => {
                       const collected = loan.schedule.reduce((s, e) => s + (Number(e.paid_principal) + Number(e.paid_interest)), 0);
                       const totalExpected = Number(loan.lending_amount) + Number(loan.interest_amount);
                       const progress = (collected / (totalExpected || 1)) * 100;
                       
                       return (
                          <div key={loan.loan_id} className="p-10 hover:bg-white/50 transition-all group space-y-8">
                             <div className="flex justify-between items-start">
                                <div>
                                   <div className="flex items-center gap-3 mb-2">
                                      <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase border shadow-sm ${loan.loan_status === LoanStatus.ACTIVE ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-rose-50 text-rose-600 border-rose-100'}`}>
                                        {loan.loan_status}
                                      </span>
                                      <span className="text-[10px] font-bold text-slate-300 uppercase tracking-widest">ID: #{loan.loan_id.slice(0, 8).toUpperCase()}</span>
                                   </div>
                                   <h4 className="text-2xl font-black text-[#1a2e35]">₹{Number(loan.lending_amount).toLocaleString()} Deployment</h4>
                                   <p className="text-[11px] font-bold text-slate-400 mt-1">Maturity Date: {loan.end_date}</p>
                                </div>
                                <button onClick={() => { navigate('/loans'); }} className="p-4 bg-slate-50 border border-slate-100 rounded-3xl text-[#13747d] group-hover:bg-[#13747d] group-hover:text-white transition-all shadow-sm">
                                   <ChevronRight size={24}/>
                                </button>
                             </div>

                             <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden shadow-inner">
                                <div className="h-full bg-[#13747d] transition-all duration-1000" style={{ width: `${progress}%` }}></div>
                             </div>
                             
                             <div className="flex justify-between items-center text-[10px] font-black uppercase tracking-widest">
                                <span className="text-slate-400">Recovery Progress</span>
                                <span className="text-[#13747d]">{progress.toFixed(1)}% Settled</span>
                             </div>
                          </div>
                       );
                    })}
                    {groupLoans.length === 0 && (
                      <div className="p-20 text-center space-y-4">
                         <Briefcase size={48} className="mx-auto text-slate-100" />
                         <p className="text-sm font-bold text-slate-300 uppercase tracking-[0.2em]">Zero assets deployed in this hub registry.</p>
                      </div>
                    )}
                 </div>
              </div>
           </div>

           <div className="col-span-12 lg:col-span-4 space-y-8">
              {/* Regional Custodians */}
              <div className="glass-card p-10 rounded-[48px] border border-white shadow-sm">
                 <p className="text-[10px] font-black text-slate-400 uppercase mb-8 flex items-center gap-3 tracking-[0.2em]">
                   <Users size={18}/> Portfolio Custodians ({groupMembers.length})
                 </p>
                 <div className="space-y-4">
                    {groupMembers.map(m => (
                       <div key={m.borrower_id} className="p-5 bg-white border border-slate-100 rounded-[32px] flex items-center gap-5 shadow-sm hover:shadow-md transition-all group relative">
                          <div className="w-14 h-14 rounded-2xl bg-[#13747d] flex items-center justify-center text-white text-sm font-black uppercase shadow-lg group-hover:scale-105 transition-transform">
                            {m.full_name.slice(0,2)}
                          </div>
                          <div className="flex-1 min-w-0">
                             <p className="text-base font-black text-slate-800 truncate uppercase tracking-tight">{m.full_name}</p>
                             <p className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">{m.phone_number}</p>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                             {selectedGroup.group_leader_id === m.borrower_id && (
                               <span className="px-3 py-1 bg-[#13747d] text-white rounded-full text-[8px] font-black uppercase shadow-sm">Leader</span>
                             )}
                             <button onClick={() => { if(confirm("Detach member?")) { dataStore.removeMemberFromGroup(selectedGroupId!, m.borrower_id); setData(dataStore.get()); }}} className="p-2 text-rose-300 hover:text-rose-500 opacity-0 group-hover:opacity-100 transition-opacity">
                               <Trash2 size={14}/>
                             </button>
                          </div>
                       </div>
                    ))}
                 </div>
                 {groupMembers.length === 0 && (
                   <p className="text-center py-10 text-[10px] font-black text-slate-300 uppercase tracking-widest">Hub is empty</p>
                 )}
              </div>

              {/* Join Hub Protocol */}
              <div className="glass-card p-8 rounded-[48px] border border-indigo-100 bg-indigo-50/30 space-y-6">
                 <p className="text-[10px] font-black text-indigo-400 uppercase tracking-widest flex items-center gap-2"><UserPlus size={16}/> Join Hub Protocol</p>
                 <div className="space-y-4">
                    <select 
                      className="w-full px-5 py-4 bg-white border border-indigo-100 rounded-2xl text-xs font-black outline-none shadow-sm appearance-none cursor-pointer"
                      value={selectedNewMemberId}
                      onChange={e => setSelectedNewMemberId(e.target.value)}
                    >
                      <option value="">Select unassigned custodian...</option>
                      {unassignedBorrowers.map(b => (
                        <option key={b.borrower_id} value={b.borrower_id}>{b.full_name} ({b.phone_number})</option>
                      ))}
                    </select>
                    <button 
                      onClick={handleAddMember}
                      disabled={!selectedNewMemberId}
                      className="w-full bg-indigo-600 text-white font-black py-4 rounded-2xl text-[10px] uppercase tracking-widest shadow-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all"
                    >
                      Authorize Assignment
                    </button>
                 </div>
              </div>

              {/* Administrative Protocol */}
              <div className="glass-card p-10 rounded-[56px] bg-[#1a2e35] text-white shadow-2xl space-y-10 relative overflow-hidden group">
                 <div className="relative z-10">
                   <p className="text-[10px] font-black text-slate-500 uppercase tracking-[0.4em] mb-12">Administrative Protocol</p>
                   <div className="space-y-4">
                      <button className="w-full bg-white/5 border border-white/10 py-6 rounded-[28px] text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all flex items-center justify-center gap-4">
                        <Edit2 size={16}/> Update Meta Registry
                      </button>
                      <button onClick={() => { if(confirm("Terminate Hub?")) { dataStore.softDelete('group', selectedGroupId!); setActiveTab('list'); setData(dataStore.get()); } }} className="w-full bg-rose-500/10 border border-rose-500/20 py-6 rounded-[28px] text-[10px] font-black uppercase text-rose-500 tracking-widest hover:bg-rose-500 hover:text-white transition-all flex items-center justify-center gap-4 shadow-xl">
                        <Trash2 size={16}/> Terminate Portfolio Hub
                      </button>
                   </div>
                 </div>
                 <Calculator size={220} className="absolute right-[-15%] bottom-[-15%] opacity-5 -rotate-12 pointer-events-none group-hover:scale-110 group-hover:rotate-0 duration-1000" />
              </div>
           </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      <header className="flex flex-col md:flex-row justify-between items-center gap-6 mb-10">
        <div className="relative w-full md:w-80 group">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-[#13747d] opacity-50" size={16} />
          <input className="w-full pl-12 pr-4 py-4 bg-white/60 border border-white rounded-[24px] outline-none text-xs font-black text-[#1a2e35] shadow-sm focus:ring-4 focus:ring-[#13747d]/5 transition-all focus:bg-white" placeholder="Filter portfolio labels..." value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <button onClick={() => { setIsAdding(!isAdding); resetForm(); }} className="bg-[#13747d] text-white px-10 py-5 rounded-[28px] font-black text-xs uppercase tracking-[0.2em] flex items-center justify-center gap-3 shadow-2xl hover:scale-105 transition-transform">
          <Plus size={18} /> Initiate Group Hub
        </button>
      </header>
      
      {isAdding && (
        <div className="glass-card p-16 rounded-[64px] mb-14 border border-white animate-in slide-in-from-top-6 relative overflow-hidden shadow-2xl">
           <div className="relative z-10">
             <h3 className="text-3xl font-black text-[#1a2e35] mb-14 uppercase tracking-tight">Portfolio Asset Protocol</h3>
             <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-10">
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-1">Hub Name</label>
                  <input className="w-full px-8 py-6 bg-white border border-slate-100 rounded-[32px] text-sm font-black outline-none shadow-sm focus:ring-4 focus:ring-[#13747d]/5 transition-all" value={form.group_name} onChange={e => setForm({...form, group_name: e.target.value})} placeholder="e.g. Blue Chip Mumbai" required />
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-1">Town Hub</label>
                  <select 
                    className="w-full px-8 py-6 bg-white border border-slate-100 rounded-[32px] font-black outline-none shadow-sm appearance-none cursor-pointer" 
                    value={form.town_id} 
                    onChange={e => {
                      setForm({...form, town_id: e.target.value, group_leader_id: ''}); 
                    }} 
                    required
                  >
                    <option value="">Select Town...</option>
                    {data.towns.map(t => <option key={t.town_id} value={t.town_id}>{t.town_name}</option>)}
                  </select>
                </div>
                <div className="space-y-2">
                  <label className="text-[11px] font-black text-slate-400 uppercase tracking-widest px-1">Lead Custodian</label>
                  <select 
                    className="w-full px-8 py-6 bg-white border border-slate-100 rounded-[32px] font-black outline-none shadow-sm appearance-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed" 
                    value={form.group_leader_id} 
                    onChange={e => setForm({...form, group_leader_id: e.target.value})} 
                    required 
                    disabled={!form.town_id}
                  >
                    <option value="">{form.town_id ? 'Select Lead...' : 'First select a town...'}</option>
                    {availableLeaders.map(b => <option key={b.borrower_id} value={b.borrower_id}>{b.full_name}</option>)}
                  </select>
                </div>
                <div className="col-span-3 flex gap-8 pt-12 border-t border-slate-100">
                  <button type="submit" className="flex-1 bg-[#13747d] text-white font-black py-8 rounded-[36px] uppercase text-xs tracking-[0.4em] shadow-2xl hover:scale-[1.01] transition-all">Authorize Hub Formation</button>
                  <button type="button" onClick={() => setIsAdding(false)} className="px-20 py-8 bg-white border border-slate-100 text-slate-400 font-black rounded-[36px] uppercase text-xs tracking-widest hover:bg-slate-50 transition-all">Abort</button>
                </div>
             </form>
           </div>
           <Target size={400} className="absolute right-[-10%] bottom-[-15%] opacity-[0.02] rotate-12 pointer-events-none" />
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
        {filteredGroups.map(group => {
          const portfolioAssetsCount = data.loans.filter(l => 
            l.group_id === group.group_id && 
            l.loan_status !== LoanStatus.CLOSED && 
            l.loan_status !== LoanStatus.DELETED
          ).length;
          
          return (
            <div 
              key={group.group_id} 
              onClick={() => { setSelectedGroupId(group.group_id); setActiveTab('detail'); }} 
              className="glass-card p-12 rounded-[72px] hover:shadow-2xl transition-all group border border-white cursor-pointer relative overflow-hidden shadow-lg"
            >
              <div className="w-18 h-18 bg-[#13747d] rounded-[28px] flex items-center justify-center text-white shadow-2xl mb-10 group-hover:scale-110 transition-transform">
                <Users size={36} />
              </div>
              <h4 className="text-3xl font-black text-[#1a2e35] mb-2 uppercase tracking-tight truncate">{group.group_name}</h4>
              <p className="text-[11px] font-black text-slate-400 uppercase tracking-[0.2em] mb-14">
                {data.towns.find(t => t.town_id === group.town_id)?.town_name || 'N/A'} Hub Registry
              </p>
              <div className="flex justify-between items-center border-t border-slate-100 pt-10 relative z-10">
                <div>
                  <p className="text-[10px] font-black text-slate-400 uppercase mb-1">Portfolio Pool</p>
                  <p className={`text-base font-black flex items-center gap-2 tracking-tighter ${portfolioAssetsCount > 0 ? 'text-[#13747d]' : 'text-slate-300'}`}>
                    {portfolioAssetsCount} ASSETS DEPLOYED
                  </p>
                </div>
                <button className="bg-slate-900 text-white text-[9px] font-black px-10 py-5 rounded-[28px] uppercase tracking-widest group-hover:bg-[#13747d] transition-all shadow-2xl">
                  ACCESS HUB
                </button>
              </div>
              <Shield size={200} className="absolute left-[-15%] bottom-[-20%] opacity-[0.01] rotate-[-12deg] pointer-events-none group-hover:scale-110 duration-1000" />
            </div>
          );
        })}
        {filteredGroups.length === 0 && (
          <div className="col-span-full py-48 text-center glass-card rounded-[80px] border border-white border-dashed text-slate-300 font-black uppercase tracking-[0.4em] opacity-50">
            No regional portfolio hubs identified.
          </div>
        )}
      </div>
    </div>
  );

  function resetForm() {
    setForm({ group_name: '', town_id: '', group_leader_id: '' });
  }
};

export default Groups;
