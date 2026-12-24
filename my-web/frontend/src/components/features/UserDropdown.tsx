// Mục đích file này để làm gì: Component Dropdown hiển thị menu điều hướng nhanh của người dùng khi nhấn vào Avatar.
// Các file khác hay file này có ý nghĩa như nào: Được nhúng ở Navbar (Header), giúp truy cập nhanh vào các trang Quản trị, Dashboard, Cài đặt và Đăng xuất.
// Các chức năng đặc biệt: Hiển thị các menu riêng biệt dựa vào Role (Quyền) của người dùng (ADMIN vs RESTAURANT vs NORMAL).
// Các biến, hàm đặc biệt trong file: user (lấy thông tin và role), onLogout, onSettingsClick, onClose (đóng dropdown).
'use client';

import React from 'react';
import Link from 'next/link';
import { Shield, Store, User, Settings, LogOut, Ticket, ExternalLink } from 'lucide-react';
import { motion } from 'framer-motion';
import { LABELS } from '@/constants/labels';
import { Avatar } from '@/components/base/Avatar';
import { UserRole } from '@/types/user';
import { Button } from '@/components/base/Button';

interface UserDropdownProps {
  user: { name?: string; role?: string; avatar?: string | null; [key: string]: unknown };
  onLogout: () => void;
  onSettingsClick: () => void;
  onClose?: () => void;
}

export const UserDropdown = ({ user, onLogout, onSettingsClick, onClose }: UserDropdownProps) => {
  const handleItemClick = (e: React.MouseEvent, action?: () => void) => {
    e.stopPropagation();
    if (action) {
      action();
    }
    if (onClose) {
      onClose();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="absolute right-0 top-14 w-60 bg-white dark:bg-gray-100 mixed:bg-gray-100 rounded-2xl shadow-2xl border border-gray-50 dark:border-gray-200 mixed:border-gray-200 p-2 z-50"
    >
      {/* Profile Header Link */}
      <Link 
        href="/profile" 
        onClick={(e) => handleItemClick(e)}
        className="flex items-center gap-3 px-4 py-3 border-b border-gray-50 dark:border-gray-200 mixed:border-gray-200 hover:bg-orange-50 dark:hover:bg-gray-200 mixed:hover:bg-gray-200 rounded-t-xl mb-1 transition-colors group"
      >
        <Avatar src={user.avatar} name={user.name} size={36} className="border border-white/50" />
        <div className="flex flex-col min-w-0 text-left">
          <p className="text-xs font-bold text-gray-800 dark:text-gray-900 mixed:text-gray-900 truncate group-hover:text-primary-ink transition-colors">
            {user.name}
          </p>
          <p className="text-[10px] text-gray-400 dark:text-gray-500 mixed:text-gray-500 uppercase tracking-widest font-black">
            {user.role === 'ADMIN' ? LABELS.AUTH.ADMIN :
             user.role === 'RESTAURANT' ? LABELS.AUTH.RESTAURANT_ROLE :
             user.role === 'STAFF' ? LABELS.AUTH.STAFF :
             LABELS.AUTH.CUSTOMER}
          </p>
        </div>
      </Link>

      {user.role === UserRole.ADMIN && (
        <Link href="/admin" onClick={(e) => handleItemClick(e)} className="dropdown-item">
          <Shield size={18} className="text-primary-ink" /> {LABELS.NAV.ADMIN_PANEL}
        </Link>
      )}
      {user.role === UserRole.RESTAURANT && (
        <>
          <Link href="/restaurant-admin" onClick={(e) => handleItemClick(e)} className="dropdown-item">
            <Store size={18} className="text-primary-ink" /> {LABELS.NAV.RESTAURANT_PANEL}
          </Link>
          {(user as { restaurantId?: number }).restaurantId ? (
            <Link href={`/restaurant/${(user as { restaurantId?: number }).restaurantId}`} onClick={(e) => handleItemClick(e)} className="dropdown-item">
              <ExternalLink size={18} className="text-primary-ink" /> {LABELS.NAV.MY_RESTAURANT_PAGE}
            </Link>
          ) : null}
        </>
      )}
      
      <Link href="/dashboard" onClick={(e) => handleItemClick(e)} className="dropdown-item">
        <User size={18} className="text-primary-ink" /> {LABELS.NAV.DASHBOARD}
      </Link>

      {(user.role === UserRole.RESTAURANT || user.role === UserRole.STAFF) && (
        <Link href="/pos" onClick={(e) => handleItemClick(e)} className="dropdown-item">
          <Ticket size={18} className="text-primary-ink" /> {LABELS.NAV.POS}
        </Link>
      )}

      <Button
        onClick={(e) => handleItemClick(e, onSettingsClick)}
        className="w-full dropdown-item text-left cursor-pointer"
        variant="none"
        size="none"
      >
        <Settings size={18} className="text-primary-ink" /> {LABELS.NAV.SETTINGS}
      </Button>

      <Button
        onClick={(e) => handleItemClick(e, onLogout)}
        className="w-full dropdown-item text-left text-red-600 dark:text-rose-400 mt-1 border-t border-gray-50 dark:border-gray-200 mixed:border-gray-200 hover:bg-red-50 dark:hover:bg-red-950/30 mixed:hover:bg-red-950/30 cursor-pointer"
        variant="none"
        size="none"
      >
        <LogOut size={18} /> {LABELS.COMMON.LOGOUT}
      </Button>
    </motion.div>
  );
};

