'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  Users, Plus, Trash2, Edit2, Shield, UserCheck, 
  UserX, Mail, Store, XCircle, Save, Clock, Star, 
  History, MessageSquare, Send
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Restaurant } from '@/types/restaurant';
import { Button } from '@/components/base/Button';
import { Input } from '@/components/base/Input';
import { Avatar } from '@/components/base/Avatar';
import { useStaff, StaffSubTab, StaffMember, StaffInvitation, StaffHistory, StaffReview } from './useStaff';

import { LABELS } from '@/constants/labels';
interface StaffManagerProps {
  restaurant: Restaurant | null;
  myBranches: Restaurant[];
  selectedSubTab?: StaffSubTab;
  onSubTabChange?: (tabId: StaffSubTab) => void;
}

export function StaffManager({ restaurant, myBranches, selectedSubTab, onSubTabChange }: StaffManagerProps) {
  const [isMounted, setIsMounted] = useState(false);
  const s = useStaff({ myBranches });

  useEffect(() => { setIsMounted(true); }, []);
  useEffect(() => { if (selectedSubTab) s.setActiveSubTab(selectedSubTab); }, [selectedSubTab]);

  const handleTabClick = (tabId: StaffSubTab) => {
    s.setActiveSubTab(tabId);
    if (onSubTabChange) onSubTabChange(tabId);
  };

  const renderPortal = (children: React.ReactNode) => {
    if (!isMounted || typeof document === 'undefined') return null;
    return createPortal(children, document.body);
  };

  return (
    <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-gray-800 dark:text-slate-100 flex items-center gap-2">
            <Users size={24} className="text-primary-ink" /> {LABELS.UI.STAFF_MANAGER.TITLE}
          </h2>
          <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">
            {LABELS.UI.STAFF_MANAGER.SUBTITLE}
          </p>
        </div>
        <Button onClick={s.handleOpenAddModal}
          className="shrink-0 py-2.5 px-4 font-black text-xs uppercase tracking-wider bg-primary hover:bg-primary-light text-white rounded-xl flex items-center gap-2 shadow-md shadow-primary/10 transition-all hover:scale-[1.01]">
          <Plus size={16} /> {LABELS.UI.STAFF_MANAGER.INVITE}
        </Button>
      </div>

      {/* Sub-tab pills */}
      <div className="flex overflow-x-auto no-scrollbar gap-2 pb-2 border-b border-gray-100 dark:border-slate-800">
        {([
          { id: 'active_staff' as const, label: LABELS.UI.STAFF_MANAGER.TAB_ACTIVE, icon: <Users size={16} /> },
          { id: 'pending_invitations' as const, label: LABELS.UI.STAFF_MANAGER.TAB_PENDING, icon: <Clock size={16} /> },
          { id: 'staff_histories' as const, label: LABELS.UI.STAFF_MANAGER.TAB_HISTORY, icon: <History size={16} /> },
          { id: 'staff_reviews' as const, label: LABELS.UI.STAFF_MANAGER.TAB_REVIEWS, icon: <Star size={16} /> },
        ]).map((tab) => (
          <button key={tab.id} onClick={() => handleTabClick(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-xl border transition-all cursor-pointer whitespace-nowrap ${
              s.activeSubTab === tab.id
                ? 'bg-primary text-white border-primary shadow-sm shadow-primary/10 scale-[1.01]'
                : 'bg-white dark:bg-slate-900 text-gray-500 border-gray-200 dark:border-slate-800 hover:text-gray-700 dark:hover:text-slate-300'
            }`}>
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {s.activeSubTab === 'active_staff' && <ActiveStaffTab staffList={s.staffList} toggleStatus={s.toggleStatus} onEdit={s.handleOpenEditModal} onReview={s.handleOpenReviewModal} onDelete={s.handleDeleteStaff} getBranchName={s.getBranchName} />}
      {s.activeSubTab === 'pending_invitations' && <PendingInvitationsTab invitationList={s.invitationList} getBranchName={s.getBranchName} onRevoke={s.handleRevokeInvitation} />}
      {s.activeSubTab === 'staff_histories' && <StaffHistoriesTab historyList={s.historyList} />}
      {s.activeSubTab === 'staff_reviews' && <StaffReviewsTab reviewList={s.reviewList} />}

      {/* Modal: Invite Staff */}
      {renderPortal(
        <AnimatePresence>
          {s.isAddModalOpen && (
            <div className="modal-wrapper">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => s.setIsAddModalOpen(false)} className="modal-overlay" />
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="modal-card max-w-md w-full relative z-10">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-h3 flex items-center gap-3 text-gray-900 dark:text-white"><Shield className="text-primary-ink" size={24} /> {LABELS.UI.STAFF_MANAGER.INVITE_TITLE}</h3>
                  <Button onClick={() => s.setIsAddModalOpen(false)} variant="none" size="none" className="text-gray-400 hover:text-gray-600 dark:hover:text-slate-300 transition-all"><XCircle size={28} /></Button>
                </div>
                <p className="text-xs text-gray-500 dark:text-slate-400 mb-6 -mt-4">{LABELS.UI.STAFF_MANAGER.INVITE_HINT}</p>
                <form onSubmit={s.handleInviteStaff} className="space-y-4">
                  <Input label={LABELS.UI.STAFF_MANAGER.INVITE_EMAIL} icon={Mail} type="email" required placeholder={LABELS.UI.STAFF_MANAGER.EMAIL_PLACEHOLDER} value={s.email} onChange={(e) => s.setEmail((e.target as HTMLInputElement).value)} />
                  <div className="space-y-2">
                    <label className="text-small font-semibold text-gray-700 dark:text-slate-300 ml-1">{LABELS.UI.STAFF_MANAGER.INVITE_BRANCH}</label>
                    <div className="relative group">
                      <Store className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary-ink transition-colors" size={20} />
                      <select value={s.selectedBranchId} onChange={(e) => s.setSelectedBranchId(Number(e.target.value))} className="form-input py-4 pl-12 pr-10 rounded-2xl text-sm font-semibold cursor-pointer">
                        {myBranches.map((b) => (<option key={b.id} value={b.id} className="dark:bg-slate-900">{b.name}</option>))}
                      </select>
                    </div>
                  </div>
                  <div className="flex gap-4 pt-6 border-t border-gray-100 dark:border-slate-800/80">
                    <Button type="button" variant="outline" fullWidth onClick={() => s.setIsAddModalOpen(false)}>{LABELS.UI.STAFF_MANAGER.CANCEL}</Button>
                    <Button type="submit" fullWidth className="bg-primary hover:bg-primary-light text-white font-bold flex items-center justify-center gap-2"><Send size={16} /> {LABELS.UI.STAFF_MANAGER.SEND_INVITE}</Button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      )}

      {/* Modal: Edit Staff */}
      {renderPortal(
        <AnimatePresence>
          {s.isEditModalOpen && (
            <div className="modal-wrapper">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => s.setIsEditModalOpen(false)} className="modal-overlay" />
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="modal-card max-w-md w-full relative z-10">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-h3 flex items-center gap-3 text-gray-950 dark:text-white"><Edit2 className="text-primary-ink" size={24} /> {LABELS.UI.STAFF_MANAGER.EDIT_TITLE}</h3>
                  <Button onClick={() => s.setIsEditModalOpen(false)} variant="none" size="none" className="text-gray-400 hover:text-gray-600 dark:hover:text-slate-300 transition-all"><XCircle size={28} /></Button>
                </div>
                <form onSubmit={s.handleEditStaff} className="space-y-4">
                  <Input label={LABELS.UI.STAFF_MANAGER.NAME_LABEL} type="text" required value={s.name} onChange={(e) => s.setName((e.target as HTMLInputElement).value)} />
                  <Input label={LABELS.UI.STAFF_MANAGER.LOGIN_EMAIL} type="email" disabled icon={Mail} value={s.email} className="bg-gray-200 text-gray-400 cursor-not-allowed dark:bg-slate-950" />
                  <div className="space-y-2">
                    <label className="text-small font-semibold text-gray-700 dark:text-slate-300 ml-1">{LABELS.UI.STAFF_MANAGER.BRANCH_LABEL}</label>
                    <div className="relative group">
                      <Store className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-primary-ink transition-colors" size={20} />
                      <select value={s.selectedBranchId} onChange={(e) => s.setSelectedBranchId(Number(e.target.value))} className="form-input py-4 pl-12 pr-10 rounded-2xl text-sm font-semibold cursor-pointer">
                        {myBranches.map((b) => (<option key={b.id} value={b.id} className="dark:bg-slate-900">{b.name}</option>))}
                      </select>
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-small font-semibold text-gray-700 dark:text-slate-300 ml-1">{LABELS.UI.STAFF_MANAGER.STATUS_LABEL}</label>
                    <select value={s.status} onChange={(e) => s.setStatus(e.target.value as 'ACTIVE' | 'INACTIVE')} className="form-input py-4 px-6 rounded-2xl text-sm font-semibold cursor-pointer">
                      <option value="ACTIVE" className="dark:bg-slate-900">{LABELS.UI.STAFF_MANAGER.STATUS_ACTIVE}</option>
                      <option value="INACTIVE" className="dark:bg-slate-900">{LABELS.UI.STAFF_MANAGER.STATUS_INACTIVE}</option>
                    </select>
                  </div>
                  <div className="flex gap-4 pt-6 border-t border-gray-100 dark:border-slate-800/80">
                    <Button type="button" variant="outline" fullWidth onClick={() => s.setIsEditModalOpen(false)}>{LABELS.UI.STAFF_MANAGER.CANCEL}</Button>
                    <Button type="submit" fullWidth className="bg-primary hover:bg-primary-light text-white font-bold flex items-center justify-center gap-2"><Save size={16} /> {LABELS.UI.STAFF_MANAGER.UPDATE}</Button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      )}

      {/* Modal: Review Staff */}
      {renderPortal(
        <AnimatePresence>
          {s.isReviewModalOpen && (
            <div className="modal-wrapper">
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => s.setIsReviewModalOpen(false)} className="modal-overlay" />
              <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.9, opacity: 0 }} className="modal-card max-w-md w-full relative z-10">
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-h3 flex items-center gap-3 text-gray-900 dark:text-white"><Star className="text-amber-500 fill-current" size={24} /> {LABELS.UI.STAFF_MANAGER.REVIEW_TITLE}</h3>
                  <Button onClick={() => s.setIsReviewModalOpen(false)} variant="none" size="none" className="text-gray-400 hover:text-gray-600 dark:hover:text-slate-300 transition-all"><XCircle size={28} /></Button>
                </div>
                <p className="text-xs text-gray-500 dark:text-slate-400 mb-6 -mt-4">{LABELS.UI.STAFF_MANAGER.REVIEWING} <span className="font-bold text-gray-800 dark:text-white">{s.reviewStaffName}</span></p>
                <form onSubmit={s.handleCreateReview} className="space-y-4">
                  <div className="space-y-2">
                    <label className="text-small font-semibold text-gray-700 dark:text-slate-300 ml-1">{LABELS.UI.STAFF_MANAGER.SCORE_LABEL}</label>
                    <div className="flex items-center gap-3 py-2 px-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button key={star} type="button" onClick={() => s.setRating(star)} className="hover:scale-110 transition-transform">
                          <Star size={32} className={`${star <= s.rating ? 'text-amber-500 fill-current' : 'text-gray-300 dark:text-slate-700'}`} />
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-small font-semibold text-gray-700 dark:text-slate-300 ml-1">{LABELS.UI.STAFF_MANAGER.FEEDBACK_LABEL}</label>
                    <div className="relative group">
                      <MessageSquare className="absolute left-4 top-4 text-gray-400 group-focus-within:text-primary-ink transition-colors" size={20} />
                      <textarea required placeholder={LABELS.UI.STAFF_MANAGER.FEEDBACK_PLACEHOLDER} value={s.feedback} onChange={(e) => s.setFeedback(e.target.value)} className="form-input py-4 pl-12 pr-6 rounded-2xl text-sm font-semibold h-32 resize-none" />
                    </div>
                  </div>
                  <div className="flex gap-4 pt-6 border-t border-gray-100 dark:border-slate-800/80">
                    <Button type="button" variant="outline" fullWidth onClick={() => s.setIsReviewModalOpen(false)}>{LABELS.UI.STAFF_MANAGER.CANCEL}</Button>
                    <Button type="submit" fullWidth className="bg-primary hover:bg-primary-light text-white font-bold flex items-center justify-center gap-2"><Save size={16} /> {LABELS.UI.STAFF_MANAGER.SAVE_REVIEW}</Button>
                  </div>
                </form>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      )}
    </div>
  );
}

/* ──────── Sub-components (Tab nội dung) ──────── */

function ActiveStaffTab({ staffList, toggleStatus, onEdit, onReview, onDelete, getBranchName }: {
  staffList: StaffMember[]; toggleStatus: (s: StaffMember) => void; onEdit: (s: StaffMember) => void; onReview: (s: StaffMember) => void; onDelete: (id: string, name: string) => void; getBranchName: (id: number) => string;
}) {
  if (staffList.length === 0) return (<div className="card-container text-center py-16 text-gray-400"><Users className="mx-auto text-gray-300 mb-3" size={48} /><span className="text-sm font-bold block">{LABELS.UI.STAFF_MANAGER.NO_STAFF}</span></div>);
  return (
    <div className="card-container overflow-x-auto w-full custom-scrollbar">
      <table className="w-full text-left">
        <thead><tr className="table-header-row">
          <th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_NAME}</th><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.LOGIN_EMAIL}</th><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_BRANCH}</th><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_JOINED}</th><th className="px-8 py-5 font-bold text-center">{LABELS.UI.STAFF_MANAGER.COL_STATUS}</th><th className="px-8 py-5 font-bold text-center">{LABELS.UI.STAFF_MANAGER.COL_ACTIONS}</th>
        </tr></thead>
        <tbody className="divide-y divide-gray-50 dark:divide-slate-800">
          {staffList.map((staff) => (
            <tr key={staff.id} className="hover:bg-gray-50/50 dark:hover:bg-slate-900/50 transition-all text-sm text-gray-800 dark:text-slate-200">
              <td className="px-8 py-5"><div className="flex items-center gap-3"><Avatar name={staff.name} size={36} /><div><span className="font-bold text-gray-800 dark:text-slate-100 text-base block">{staff.name}</span><span className="text-xs text-gray-400 font-medium">{LABELS.UI.STAFF_MANAGER.ROLE} {staff.role}</span></div></div></td>
              <td className="px-8 py-5 font-medium">{staff.email}</td>
              <td className="px-8 py-5"><span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 bg-gray-50 dark:bg-slate-950/60 border border-gray-200 dark:border-slate-800 rounded-xl text-slate-600 dark:text-slate-400"><Store size={14} className="text-primary-ink" />{getBranchName(staff.restaurantId)}</span></td>
              <td className="px-8 py-5 font-medium text-gray-400">{staff.createdAt}</td>
              <td className="px-8 py-5 text-center">
                <button onClick={() => toggleStatus(staff)} className={`badge-status hover:scale-[1.02] cursor-pointer select-none transition-all ${staff.status === 'ACTIVE' ? 'bg-green-50 text-green-700 border-green-100 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50' : 'bg-red-50 text-red-700 border-red-100 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-900/50'}`}>
                  {staff.status === 'ACTIVE' ? <UserCheck size={12} /> : <UserX size={12} />}
                  {staff.status === 'ACTIVE' ? LABELS.UI.STAFF_MANAGER.ACTIVE : LABELS.UI.STAFF_MANAGER.SUSPENDED}
                </button>
              </td>
              <td className="px-8 py-5">
                <div className="flex justify-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => onReview(staff)} className="text-amber-700 border-amber-100 dark:text-amber-400 dark:border-slate-800" title={LABELS.UI.STAFF_MANAGER.TAB_REVIEWS}><Star size={16} /></Button>
                  <Button variant="outline" size="sm" onClick={() => onEdit(staff)} className="text-blue-600 dark:text-blue-400" title={LABELS.UI.STAFF_MANAGER.EDIT}><Edit2 size={16} /></Button>
                  <Button variant="outline" size="sm" onClick={() => onDelete(staff.id, staff.name)} className="text-red-600 dark:text-rose-400" title={LABELS.UI.STAFF_MANAGER.REMOVE}><Trash2 size={16} /></Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PendingInvitationsTab({ invitationList, getBranchName, onRevoke }: { invitationList: StaffInvitation[]; getBranchName: (id: number) => string; onRevoke: (id: string, email: string) => void }) {
  if (invitationList.length === 0) return (<div className="card-container text-center py-16 text-gray-400"><Clock className="mx-auto text-gray-300 mb-3" size={48} /><span className="text-sm font-bold block">{LABELS.UI.STAFF_MANAGER.NO_INVITATIONS}</span></div>);
  return (
    <div className="card-container overflow-x-auto w-full custom-scrollbar">
      <table className="w-full text-left">
        <thead><tr className="table-header-row"><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_INVITE_EMAIL}</th><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_INVITE_BRANCH}</th><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_INVITED_AT}</th><th className="px-8 py-5 font-bold text-center">{LABELS.UI.STAFF_MANAGER.COL_STATUS}</th><th className="px-8 py-5 font-bold text-center">{LABELS.UI.STAFF_MANAGER.COL_ACTIONS}</th></tr></thead>
        <tbody className="divide-y divide-gray-50 dark:divide-slate-800">
          {invitationList.map((inv) => (
            <tr key={inv.id} className="hover:bg-gray-50/50 dark:hover:bg-slate-900/50 transition-all text-sm text-gray-800 dark:text-slate-200">
              <td className="px-8 py-5 font-bold">{inv.email}</td>
              <td className="px-8 py-5"><span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1 bg-gray-50 dark:bg-slate-950/60 border border-gray-200 dark:border-slate-800 rounded-xl text-slate-600 dark:text-slate-400"><Store size={14} className="text-primary-ink" />{getBranchName(inv.restaurantId)}</span></td>
              <td className="px-8 py-5 text-gray-400">{inv.createdAt}</td>
              <td className="px-8 py-5 text-center">
                <span className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-bold rounded-xl border ${inv.status === 'PENDING' ? 'bg-amber-50 text-amber-700 border-amber-100 dark:bg-amber-950/30 dark:text-amber-400 dark:border-amber-900/50' : inv.status === 'ACCEPTED' ? 'bg-green-50 text-green-700 border-green-100 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50' : 'bg-red-50 text-red-700 border-red-100 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-900/50'}`}>
                  {inv.status === 'PENDING' ? LABELS.UI.STAFF_MANAGER.PENDING : inv.status === 'ACCEPTED' ? LABELS.UI.STAFF_MANAGER.ACCEPTED : LABELS.UI.STAFF_MANAGER.DECLINED}
                </span>
              </td>
              <td className="px-8 py-5 text-center">
                {inv.status === 'PENDING' ? (<Button variant="outline" size="sm" onClick={() => onRevoke(inv.id, inv.email)} className="text-red-600 dark:text-rose-400 border-red-100 hover:bg-red-50 dark:border-slate-800">{LABELS.UI.STAFF_MANAGER.REVOKE}</Button>) : (<span className="text-xs text-gray-400">-</span>)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StaffHistoriesTab({ historyList }: { historyList: StaffHistory[] }) {
  if (historyList.length === 0) return (<div className="card-container text-center py-16 text-gray-400"><History className="mx-auto text-gray-300 mb-3" size={48} /><span className="text-sm font-bold block">{LABELS.UI.STAFF_MANAGER.NO_HISTORY}</span></div>);
  return (
    <div className="card-container overflow-x-auto w-full custom-scrollbar">
      <table className="w-full text-left">
        <thead><tr className="table-header-row"><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_TIME}</th><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_PERSON}</th><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_ACTION}</th><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_ACTOR}</th><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_BRANCH_SHORT}</th></tr></thead>
        <tbody className="divide-y divide-gray-50 dark:divide-slate-800">
          {historyList.map((h) => (
            <tr key={h.id} className="hover:bg-gray-50/50 dark:hover:bg-slate-900/50 transition-all text-sm text-gray-800 dark:text-slate-200">
              <td className="px-8 py-5 text-gray-400">{h.createdAt}</td>
              <td className="px-8 py-5"><div><span className="font-bold block">{h.userName}</span><span className="text-xs text-gray-400">{h.userEmail}</span></div></td>
              <td className="px-8 py-5">
                <span className={`inline-flex items-center gap-1 px-3 py-1 text-xs font-bold rounded-xl ${h.action === 'INVITED' ? 'bg-blue-50 text-blue-600 dark:bg-blue-950/30 dark:text-blue-400' : h.action === 'ACCEPTED' ? 'bg-green-50 text-green-700 dark:bg-emerald-950/30 dark:text-emerald-400' : h.action === 'DECLINED' ? 'bg-red-50 text-red-700 dark:bg-rose-950/30 dark:text-rose-400' : h.action === 'REVOKED' ? 'bg-gray-100 text-gray-600 dark:bg-slate-800 dark:text-gray-400' : 'bg-orange-50 text-orange-700 dark:bg-orange-950/30 dark:text-orange-400'}`}>
                  {h.action === 'INVITED' ? LABELS.UI.STAFF_MANAGER.SEND_INVITE : h.action === 'ACCEPTED' ? LABELS.UI.STAFF_MANAGER.ACCEPTED : h.action === 'DECLINED' ? LABELS.UI.STAFF_MANAGER.DECLINED : h.action === 'REVOKED' ? LABELS.UI.STAFF_MANAGER.REVOKED : LABELS.UI.STAFF_MANAGER.REMOVED}
                </span>
              </td>
              <td className="px-8 py-5 font-medium">{h.performedBy}</td>
              <td className="px-8 py-5">{h.restaurantName}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function StaffReviewsTab({ reviewList }: { reviewList: StaffReview[] }) {
  if (reviewList.length === 0) return (<div className="card-container text-center py-16 text-gray-400"><Star className="mx-auto text-gray-300 mb-3" size={48} /><span className="text-sm font-bold block">{LABELS.UI.STAFF_MANAGER.NO_REVIEWS}</span></div>);
  return (
    <div className="card-container overflow-x-auto w-full custom-scrollbar">
      <table className="w-full text-left">
        <thead><tr className="table-header-row"><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_STAFF}</th><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_BRANCH_SHORT}</th><th className="px-8 py-5 font-bold text-center">{LABELS.UI.STAFF_MANAGER.COL_SCORE}</th><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_FEEDBACK}</th><th className="px-8 py-5 font-bold">{LABELS.UI.STAFF_MANAGER.COL_REVIEWED_AT}</th></tr></thead>
        <tbody className="divide-y divide-gray-50 dark:divide-slate-800">
          {reviewList.map((r) => (
            <tr key={r.id} className="hover:bg-gray-50/50 dark:hover:bg-slate-900/50 transition-all text-sm text-gray-800 dark:text-slate-200">
              <td className="px-8 py-5"><div><span className="font-bold block">{r.userName}</span><span className="text-xs text-gray-400">{r.userEmail}</span></div></td>
              <td className="px-8 py-5 font-medium">{r.restaurantName}</td>
              <td className="px-8 py-5"><div className="flex items-center justify-center gap-1 text-amber-700 dark:text-amber-400 font-extrabold"><Star size={16} className="fill-current" /><span>{r.rating}/5</span></div></td>
              <td className="px-8 py-5 max-w-xs truncate font-medium text-gray-600 dark:text-slate-400" title={r.feedback}>{r.feedback || LABELS.UI.STAFF_MANAGER.NO_FEEDBACK}</td>
              <td className="px-8 py-5 text-gray-400">{r.createdAt}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
