/**
 * DashboardCharts — Lazy-loaded chart wrapper to avoid blocking initial dashboard render.
 * This file is only loaded when chart data is ready and the component is in view.
 */
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell, Legend } from 'recharts';
import { TrendingUp, UserCheck } from 'lucide-react';

interface Props {
  weeklyStats: any[];
  todayPieData: { name: string; value: number }[];
  colors: string[];
}

const DashboardCharts = ({ weeklyStats, todayPieData, colors }: Props) => (
  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-5">
    {/* Weekly Chart */}
    <div className="lg:col-span-2 bg-white dark:bg-[#121D18] rounded-2xl p-4 sm:p-5 border border-[#DCE5E0] dark:border-[#273B31] shadow-sm">
      <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary mb-4 flex items-center gap-2">
        <span className="w-8 h-8 rounded-xl bg-[#D1FAE5] dark:bg-emerald-950/60 text-[#065F46] dark:text-emerald-300 flex items-center justify-center shrink-0">
          <TrendingUp size={16} />
        </span>
        Statistik Kehadiran 7 Hari
      </h3>
      <div className="h-44 md:h-56">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={weeklyStats} margin={{ top: 5, right: 5, left: -22, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#DCE5E0" strokeOpacity={0.6} />
            <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#52675D' }} />
            <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11, fill: '#52675D' }} />
            <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #DCE5E0', boxShadow: '0 6px 20px rgba(5,46,30,0.08)', fontSize: '12px' }} />
            <Bar dataKey="Hadir" stackId="a" fill="#059669" radius={[0, 0, 4, 4]} />
            <Bar dataKey="Terlambat" stackId="a" fill="#f59e0b" />
            <Bar dataKey="Izin" stackId="a" fill="#3b82f6" />
            <Bar dataKey="Alpa" stackId="a" fill="#ef4444" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>

    {/* Pie Chart Today */}
    <div className="bg-white dark:bg-[#121D18] rounded-2xl p-4 sm:p-5 border border-[#DCE5E0] dark:border-[#273B31] shadow-sm">
      <h3 className="text-sm font-bold text-text-primary dark:text-text-darkPrimary mb-2 flex items-center gap-2">
        <span className="w-8 h-8 rounded-xl bg-[#D1FAE5] dark:bg-emerald-950/60 text-[#065F46] dark:text-emerald-300 flex items-center justify-center shrink-0">
          <UserCheck size={16} />
        </span>
        Komposisi Hari Ini
      </h3>
      {todayPieData.length > 0 ? (
        <div className="h-44 md:h-52">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={todayPieData} cx="50%" cy="50%" innerRadius={36} outerRadius={58} paddingAngle={3} dataKey="value">
                {todayPieData.map((_, i) => <Cell key={i} fill={colors[i]} />)}
              </Pie>
              <Tooltip contentStyle={{ borderRadius: '12px', border: '1px solid #DCE5E0', fontSize: '12px' }} />
              <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className="h-52 flex items-center justify-center text-text-secondary text-sm">Belum ada data kehadiran hari ini</div>
      )}
    </div>
  </div>
);

export default DashboardCharts;
