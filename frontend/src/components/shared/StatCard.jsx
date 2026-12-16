import { motion } from 'framer-motion';

export const StatCard = ({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  variant = 'light',
  accentColor = 'indigo',
}) => {
  const isAdmin = variant === 'admin';
  const accents = {
    purple: 'bg-purple-500/15 text-purple-400 border-purple-500/25',
    blue: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20',
    emerald: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20',
    amber: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20',
    rose: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20',
    indigo: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border-indigo-500/20',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={`rounded-2xl p-5 transition-all ${
        isAdmin
          ? 'glass-admin text-slate-100 hover:border-purple-400/40'
          : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className={`text-xs font-medium uppercase tracking-wider ${isAdmin ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}`}>
            {title}
          </p>
          <p className="mt-2 text-2xl font-display font-bold tracking-tight">{value}</p>
        </div>
        {Icon && (
          <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${accents[accentColor] || accents.indigo}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>
      {(subtitle || trend) && (
        <div className="mt-3 flex items-center justify-between text-xs">
          <span className={isAdmin ? 'text-slate-400' : 'text-slate-500 dark:text-slate-400'}>{subtitle}</span>
          {trend && <span className="font-semibold text-emerald-500">{trend}</span>}
        </div>
      )}
    </motion.div>
  );
};
