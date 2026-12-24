/**
 * Mục đích file này để làm gì: Component hiển thị danh sách các ca làm việc của nhân viên thu ngân máy POS.
 * Các file khác hay file này có ý nghĩa như thế nào: Được nhúng trong HistoryManager nhằm quản lý thời gian phục vụ, doanh thu thu về của nhân viên theo từng ca làm việc.
 * Các chức năng đặc biệt: Tự động phân loại ca đang chạy và ca đã đóng, tính toán doanh thu ca trực, hiển thị tên máy POS kết nối.
 */
'use client';

import React, { useState, useEffect } from 'react';
import { historyService, StaffShift } from '@/services/history.service';
import { formatCurrency } from '@/utils/formatters';
import { toast } from '@/store/useToastStore';
import { Button } from '@/components/base/Button';
import { User, LogIn, LogOut, ShoppingBag, DollarSign, Monitor } from 'lucide-react';

import { LABELS, getDateLocale } from '@/constants/labels';
interface StaffShiftManagerProps {
  restaurantId: number;
}

export function StaffShiftManager({ restaurantId }: StaffShiftManagerProps) {
  const [shifts, setShifts] = useState<StaffShift[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchShifts = async () => {
    setLoading(true);
    try {
      const data = await historyService.getStaffShifts(restaurantId);
      setShifts(data);
    } catch (e: any) {
      console.error('Lỗi khi tải ca làm việc:', e);
      toast.error(LABELS.UI.STAFF_SHIFTS.LOAD_FAILED);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (restaurantId) fetchShifts();
  }, [restaurantId]);

  return (
    <div className="space-y-6">
      {/* Bảng danh sách ca làm việc */}
      <div className="bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-sm">
        <div className="px-6 py-5 border-b border-gray-100 dark:border-slate-800 flex justify-between items-center">
          <h3 className="text-sm font-black text-gray-800 dark:text-slate-100">{LABELS.UI.STAFF_SHIFTS.TITLE}</h3>
          <Button onClick={fetchShifts} size="sm" variant="outline" className="text-xs font-bold py-2">{LABELS.UI.STAFF_SHIFTS.REFRESH}</Button>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="text-center py-16 text-gray-400 font-bold text-xs">{LABELS.UI.STAFF_SHIFTS.LOADING}</div>
          ) : shifts.length === 0 ? (
            <div className="text-center py-16 text-gray-400 font-bold text-xs">{LABELS.UI.STAFF_SHIFTS.EMPTY}</div>
          ) : (
            <table className="w-full text-left text-xs font-semibold text-gray-700 dark:text-slate-300">
              <thead>
                <tr className="bg-gray-50/50 dark:bg-slate-950/40 text-gray-400 uppercase tracking-wider text-[10px] border-b border-gray-100 dark:border-slate-800">
                  <th className="px-6 py-4">{LABELS.UI.STAFF_SHIFTS.COL_STAFF}</th>
                  <th className="px-6 py-4">{LABELS.UI.STAFF_SHIFTS.COL_TERMINAL}</th>
                  <th className="px-6 py-4">{LABELS.UI.STAFF_SHIFTS.COL_START}</th>
                  <th className="px-6 py-4">{LABELS.UI.STAFF_SHIFTS.COL_END}</th>
                  <th className="px-6 py-4 text-center">{LABELS.UI.STAFF_SHIFTS.COL_ORDERS}</th>
                  <th className="px-6 py-4 text-right">Doanh thu ca</th>
                  <th className="px-6 py-4 text-center">{LABELS.UI.STAFF_SHIFTS.COL_STATUS}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100 dark:divide-slate-800">
                {shifts.map((shift) => {
                  const isActive = !shift.clockOut;
                  return (
                    <tr key={shift.id} className="hover:bg-gray-50/30 dark:hover:bg-slate-950/20 transition-colors">
                      <td className="px-6 py-4 font-bold text-gray-900 dark:text-white flex items-center gap-1.5 pt-4">
                        <User size={14} className="text-gray-400" />
                        {shift.staffName}
                      </td>
                      <td className="px-6 py-4 text-gray-500 font-medium">
                        {shift.terminalName ? (
                          <span className="flex items-center gap-1">
                            <Monitor size={12} className="text-gray-400" />
                            {shift.terminalName}
                          </span>
                        ) : '-'}
                      </td>
                      <td className="px-6 py-4 text-gray-400 font-medium">
                        <span className="flex items-center gap-1">
                          <LogIn size={12} className="text-emerald-700 dark:text-emerald-400" />
                          {new Date(shift.clockIn).toLocaleString(getDateLocale())}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-gray-400 font-medium">
                        {shift.clockOut ? (
                          <span className="flex items-center gap-1">
                            <LogOut size={12} className="text-rose-600 dark:text-rose-400" />
                            {new Date(shift.clockOut).toLocaleString(getDateLocale())}
                          </span>
                        ) : (
                          <span className="text-emerald-700 dark:text-emerald-400 font-bold italic">{LABELS.UI.STAFF_SHIFTS.RUNNING}</span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-center font-black text-gray-900 dark:text-white">
                        <span className="flex items-center gap-1 justify-center">
                          <ShoppingBag size={12} className="text-gray-500" />
                          {shift.totalOrders}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-black text-emerald-700 dark:text-emerald-400">
                        <span className="flex items-center gap-1 justify-end">
                          <DollarSign size={12} className="text-emerald-700 dark:text-emerald-400" />
                          {formatCurrency(shift.totalRevenue)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <span className={`inline-flex items-center px-2 py-0.5 text-[9px] font-black rounded-lg border ${
                          isActive
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-100 dark:bg-emerald-950/30 dark:text-emerald-400 dark:border-emerald-900/50'
                            : 'bg-gray-50 text-gray-500 border-gray-200 dark:bg-slate-900 dark:text-slate-400 dark:border-slate-800'
                        }`}>
                          {isActive ? LABELS.UI.STAFF_SHIFTS.ACTIVE : LABELS.UI.STAFF_SHIFTS.CLOSED}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
