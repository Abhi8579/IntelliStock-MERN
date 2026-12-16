import { Boxes } from 'lucide-react';

export const BrandLogo = ({ variant = 'default', showTagline = false }) => {
  const palette =
    variant === 'admin'
      ? 'from-purple-500 to-indigo-600 shadow-purple-500/30'
      : variant === 'manager'
      ? 'from-blue-600 to-indigo-700 shadow-blue-500/25'
      : variant === 'employee'
      ? 'from-emerald-500 to-teal-600 shadow-emerald-500/25'
      : 'from-indigo-600 via-purple-600 to-blue-600 shadow-indigo-500/25';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <div
        className={`w-9 h-9 rounded-xl bg-gradient-to-br ${palette} shadow-lg flex items-center justify-center text-white shrink-0`}
      >
        <Boxes className="w-5 h-5" />
      </div>
      <div className="leading-tight">
        <span className="font-display font-bold text-lg tracking-tight">IntelliStock</span>
        {showTagline && (
          <p className="text-[11px] opacity-75 font-medium">Manage Inventory. Empower Teams.</p>
        )}
      </div>
    </div>
  );
};
