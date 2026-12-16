import { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  Shield,
  Briefcase,
  UserCheck,
  ArrowRight,
  Boxes,
  Lock,
  BarChart3,
  Repeat,
  CheckCircle2,
  ClipboardCheck,
  MessageSquare,
  ChevronDown,
  Mail,
  Phone,
  MapPin,
} from 'lucide-react';
import { Warehouse3DScene } from '../../components/three/Warehouse3DScene';
import { toast } from 'sonner';

const features = [
  {
    icon: Boxes,
    title: 'Atomic Multi-Warehouse Stock',
    desc: 'MongoDB transaction-backed inventory reservations, weighted average costing, and zero negative-stock guarantees.',
  },
  {
    icon: ClipboardCheck,
    title: 'End-to-End Procurement & POS',
    desc: 'High-value PO approval limits, partial receiving, customer billing, printable invoices, and return restocking.',
  },
  {
    icon: Repeat,
    title: 'Controlled Stock Transfers',
    desc: '5-stage transfer pipeline (Requested → Approved → Dispatched → In Transit → Received) across hubs.',
  },
  {
    icon: CheckCircle2,
    title: 'Kanban Workforce & Attendance',
    desc: 'Drag-and-drop task boards, manager verification gates, server-timestamped check-ins, and leave workflows.',
  },
  {
    icon: MessageSquare,
    title: 'Real-Time Socket.IO Comms',
    desc: 'Authorized warehouse channels, direct messaging, typing indicators, live presence, and instant notifications.',
  },
  {
    icon: BarChart3,
    title: 'Deterministic Smart Insights',
    desc: 'Lead-time reorder alerts, slow-moving SKU detection, expiry tracking, and executive P&L analytics in INR.',
  },
];

const faqs = [
  {
    q: 'How does IntelliStock enforce role and warehouse isolation?',
    a: 'Every API endpoint checks signed JWT tokens, role authorization, and assigned warehouse IDs on the backend. Users cannot access another portal or warehouse by altering URLs.',
  },
  {
    q: 'How are stock quantities protected from concurrent overselling?',
    a: 'All reservations, fulfillments, and PO receipts run inside MongoDB Replica Set ACID transactions with atomic conditional updates and idempotency keys.',
  },
  {
    q: 'Does IntelliStock require paid AI or third-party payment APIs?',
    a: 'No. Smart reorder quantities, safety stock, and slow-moving product insights use transparent deterministic business formulas, and payments record actual verified settlement entries.',
  },
  {
    q: 'How do I register the first Admin on a new or existing MongoDB database?',
    a: 'Visit /register (or /setup) to create your Admin account right from the UI, even when connecting a previously used MongoDB cluster. Once logged in, click "Lock This Account as Admin" on the Admin Dashboard or Settings to lock /register permanently.',
  },
];

export const LandingPage = () => {
  const [mouseOffset, setMouseOffset] = useState({ x: 0, y: 0 });
  const [openFaq, setOpenFaq] = useState(0);
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });

  const handleMouseMove = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const y = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    setMouseOffset({ x, y });
  };

  const submitContact = (e) => {
    e.preventDefault();
    toast.success('Inquiry received! Our enterprise onboarding team will reach out shortly.');
    setContactForm({ name: '', email: '', message: '' });
  };

  return (
    <div>
      {/* Hero Section */}
      <section
        onMouseMove={handleMouseMove}
        className="relative overflow-hidden bg-gradient-to-b from-slate-950 via-[#0d1430] to-slate-900 text-white py-16 sm:py-24"
      >
        <div
          className="absolute inset-0 opacity-30 pointer-events-none"
          style={{
            backgroundImage: 'radial-gradient(circle at 20% 25%, #7c3aed 0%, transparent 40%), radial-gradient(circle at 80% 70%, #2563eb 0%, transparent 45%)',
            transform: `translate3d(${mouseOffset.x * -12}px, ${mouseOffset.y * -12}px, 0)`,
          }}
        />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10 grid lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-6 space-y-6"
          >
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-purple-500/15 border border-purple-400/30 text-purple-200 text-xs font-semibold">
              <Lock className="w-3.5 h-3.5" /> Enterprise Multi-Warehouse & Workforce SaaS
            </div>
            <h1 className="font-display font-extrabold text-4xl sm:text-5xl lg:text-6xl tracking-tight leading-[1.08]">
              Manage Inventory.{' '}
              <span className="bg-gradient-to-r from-purple-400 via-blue-400 to-emerald-400 bg-clip-text text-transparent">
                Empower Teams.
              </span>{' '}
              Grow Business.
            </h1>
            <p className="text-slate-300 text-base sm:text-lg max-w-xl leading-relaxed">
              IntelliStock unifies atomic warehouse inventory, procurement, POS billing, task verification, attendance, and real-time communication across three dedicated role portals.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="#portals"
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 font-semibold text-sm shadow-lg shadow-purple-600/30 hover:opacity-95 flex items-center gap-2"
              >
                Launch a Portal <ArrowRight className="w-4 h-4" />
              </a>
              <a
                href="#workflow"
                className="px-6 py-3 rounded-xl bg-white/10 border border-white/15 font-semibold text-sm hover:bg-white/15"
              >
                Explore Platform Workflow
              </a>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.5, delay: 0.1 }}
            className="lg:col-span-6"
          >
            <Warehouse3DScene mouseOffset={mouseOffset} />
          </motion.div>
        </div>
      </section>

      {/* Animated Stats Strip */}
      <section className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {[
            ['99.98%', 'Stock Accuracy Guarantee'],
            ['3 Portals', 'Admin • Manager • Employee'],
            ['ACID Tx', 'Zero Negative Inventory'],
            ['Real-Time', 'Socket.IO Chat & Alerts'],
          ].map(([val, label]) => (
            <div key={label} className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60">
              <p className="font-display font-extrabold text-2xl sm:text-3xl text-indigo-600 dark:text-purple-400">{val}</p>
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400 mt-1">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Three Interactive Portal Login Cards */}
      <section id="portals" className="py-20 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-purple-400">
            Role-Isolated Architecture
          </span>
          <h2 className="font-display font-bold text-3xl sm:text-4xl mt-2">
            Three Purpose-Built Portals
          </h2>
          <p className="text-slate-600 dark:text-slate-400 mt-3 text-sm sm:text-base">
            Every role operates inside an independent workspace engineered specifically for their daily responsibilities and security boundaries.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {/* Admin Card */}
          <motion.div
            whileHover={{ y: -6 }}
            className="rounded-3xl p-7 bg-gradient-to-br from-[#070B19] via-[#101736] to-[#1e1b4b] text-white border border-purple-500/30 shadow-xl flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-purple-500/20 border border-purple-400/30 flex items-center justify-center text-purple-300 mb-5">
                <Shield className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-purple-300">Executive Control Center</span>
              <h3 className="font-display font-bold text-2xl mt-1">Admin Portal</h3>
              <p className="text-sm text-slate-300 mt-3 leading-relaxed">
                Complete business control, P&L financial analytics, multi-warehouse oversight, manager & employee provisioning, high-value approvals, and immutable audit trails.
              </p>
            </div>
            <Link
              to="/admin/login"
              className="mt-8 w-full py-3 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 shadow-lg shadow-purple-600/30"
            >
              Sign in as Admin <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>

          {/* Manager Card */}
          <motion.div
            whileHover={{ y: -6 }}
            className="rounded-3xl p-7 bg-white dark:bg-slate-900 border-2 border-blue-500/30 shadow-xl flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center mb-5 shadow-lg shadow-blue-600/25">
                <Briefcase className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-blue-600 dark:text-blue-400">Operations Workspace</span>
              <h3 className="font-display font-bold text-2xl mt-1">Manager Portal</h3>
              <p className="text-sm text-slate-600 dark:text-slate-400 mt-3 leading-relaxed">
                Assigned warehouse operations, procurement, POS sales billing, Kanban task delegation, verification gates, stock transfers, and team attendance supervision.
              </p>
            </div>
            <Link
              to="/manager/login"
              className="mt-8 w-full py-3 rounded-xl bg-blue-600 text-white font-semibold text-sm flex items-center justify-center gap-2 hover:bg-blue-700 shadow-lg shadow-blue-600/25"
            >
              Sign in as Manager <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>

          {/* Employee Card */}
          <motion.div
            whileHover={{ y: -6 }}
            className="rounded-3xl p-7 bg-gradient-to-br from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/40 border-2 border-emerald-500/30 shadow-xl flex flex-col justify-between"
          >
            <div>
              <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mb-5 shadow-lg shadow-emerald-600/25">
                <UserCheck className="w-6 h-6" />
              </div>
              <span className="text-[11px] font-mono uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Personal Workstation</span>
              <h3 className="font-display font-bold text-2xl mt-1">Employee Portal</h3>
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-3 leading-relaxed">
                Personal task board, barcode scanning, authorized stock entry & dispatch, physical stock verification, damage reporting, shift check-in/out, and leave applications.
              </p>
            </div>
            <Link
              to="/employee/login"
              className="mt-8 w-full py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-semibold text-sm flex items-center justify-center gap-2 hover:opacity-95 shadow-lg shadow-emerald-600/25"
            >
              Sign in as Employee <ArrowRight className="w-4 h-4" />
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Feature Showcase */}
      <section id="features" className="py-20 bg-white dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-14">
            <span className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-purple-400">Platform Capabilities</span>
            <h2 className="font-display font-bold text-3xl sm:text-4xl mt-2">Built for Real Operational Scale</h2>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((f) => {
              const Icon = f.icon;
              return (
                <div key={f.title} className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-indigo-400/50 transition">
                  <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-purple-400 flex items-center justify-center mb-4">
                    <Icon className="w-5 h-5" />
                  </div>
                  <h3 className="font-display font-bold text-lg">{f.title}</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">{f.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Workflow Section */}
      <section id="workflow" className="py-20 max-w-7xl mx-auto px-4 sm:px-6">
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-purple-400">Closed-Loop Accountability</span>
          <h2 className="font-display font-bold text-3xl sm:text-4xl mt-2">How IntelliStock Works End-to-End</h2>
        </div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {[
            ['01', 'Provision & Govern', 'Admin sets up regional warehouses, assigns Managers, configures PO limits, and provisions staff.'],
            ['02', 'Procure & Verify', 'Managers raise POs; high-value orders route to Admin; Employees receive and verify batches.'],
            ['03', 'Reserve & Dispatch', 'POS sales reserve stock atomically; Employees dispatch verified items with invoice generation.'],
            ['04', 'Analyze & Reorder', 'Weighted-average COGS, net profit, and deterministic reorder alerts update live dashboards.'],
          ].map(([step, title, desc]) => (
            <div key={step} className="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 relative">
              <span className="font-mono text-3xl font-bold text-indigo-500/20">{step}</span>
              <h3 className="font-display font-bold text-lg mt-2">{title}</h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">{desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="py-20 bg-white dark:bg-slate-900/60 border-y border-slate-200 dark:border-slate-800">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <h2 className="font-display font-bold text-3xl text-center mb-10">Frequently Asked Questions</h2>
          <div className="space-y-3">
            {faqs.map((item, idx) => (
              <div key={item.q} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 overflow-hidden">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full px-5 py-4 text-left font-semibold text-sm flex items-center justify-between"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`w-4 h-4 transition-transform ${openFaq === idx ? 'rotate-180' : ''}`} />
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-4 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">{item.a}</div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Section */}
      <section id="contact" className="py-20 max-w-6xl mx-auto px-4 sm:px-6 grid md:grid-cols-2 gap-10 items-center">
        <div className="space-y-4">
          <span className="text-xs font-bold uppercase tracking-widest text-indigo-600 dark:text-purple-400">Enterprise Onboarding</span>
          <h2 className="font-display font-bold text-3xl">Ready to Modernize Your Warehouses?</h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
            Deploy IntelliStock with multi-warehouse RBAC, barcode scanning, and real-time operations monitoring.
          </p>
          <div className="space-y-2.5 pt-2 text-sm text-slate-600 dark:text-slate-300">
            <p className="flex items-center gap-2"><Mail className="w-4 h-4 text-indigo-500" /> support@intellistock.app</p>
            <p className="flex items-center gap-2"><Phone className="w-4 h-4 text-indigo-500" /> +91 22 4890 1100</p>
            <p className="flex items-center gap-2"><MapPin className="w-4 h-4 text-indigo-500" /> Bhiwandi Logistics Park, Mumbai, India</p>
          </div>
        </div>
        <form onSubmit={submitContact} className="p-6 rounded-3xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-lg space-y-4">
          <input
            required
            value={contactForm.name}
            onChange={(e) => setContactForm({ ...contactForm, name: e.target.value })}
            placeholder="Your Full Name"
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
          <input
            required
            type="email"
            value={contactForm.email}
            onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
            placeholder="Work Email"
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
          <textarea
            required
            rows={3}
            value={contactForm.message}
            onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
            placeholder="Tell us about your warehouses and team size..."
            className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent text-sm"
          />
          <button type="submit" className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm">
            Request Enterprise Demo
          </button>
        </form>
      </section>
    </div>
  );
};
