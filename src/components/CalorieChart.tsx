import { useId } from 'react'
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { NutritionPoint } from '../lib/analytics'
import { formatNumber } from '../lib/utils'

interface TooltipItem {
  dataKey?: string | number
  value?: number | string
  color?: string
}

function CalorieTooltip({
  active,
  payload,
}: {
  active?: boolean
  payload?: TooltipItem[]
}) {
  if (!active || !payload || !payload.length) return null
  const point = (payload[0] as TooltipItem & { payload?: NutritionPoint }).payload
  if (!point) return null
  const surplus = point.balance > 0
  return (
    <div className="min-w-[200px] rounded-xl border border-white/10 bg-ink-900/95 px-3.5 py-3 text-xs shadow-2xl backdrop-blur">
      <div className="mb-2 flex items-center justify-between gap-4">
        <span className="font-semibold text-white">{point.label}</span>
        <span className="text-[10px] text-zinc-500">{point.date}</span>
      </div>
      <div className="space-y-1.5">
        <Row color="#b7f04a" label="Consumido" value={`${formatNumber(point.calories)} kcal`} />
        <Row color="#34d399" label="Ideal" value={`${formatNumber(point.ideal)} kcal`} />
        <Row color="#fbbf24" label="Mínimo" value={`${formatNumber(point.minimum)} kcal`} />
        <div className="my-1.5 border-t border-white/[0.06]" />
        <Row
          color="#38bdf8"
          label={surplus ? 'Superávit' : 'Falta para o ideal'}
          value={`${formatNumber(Math.abs(point.balance))} kcal`}
        />
        <div className="my-1.5 border-t border-white/[0.06]" />
        <div className="grid grid-cols-3 gap-2 text-[10px] text-zinc-500">
          <span>
            P <span className="text-zinc-200">{formatNumber(point.protein, 1)}g</span>
          </span>
          <span>
            C <span className="text-zinc-200">{formatNumber(point.carbs, 1)}g</span>
          </span>
          <span>
            G <span className="text-zinc-200">{formatNumber(point.fat, 1)}g</span>
          </span>
        </div>
      </div>
    </div>
  )
}

function Row({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="flex items-center gap-1.5 text-zinc-400">
        <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
        {label}
      </span>
      <span className="font-medium text-zinc-100">{value}</span>
    </div>
  )
}

export function CalorieChart({
  data,
  height = 300,
  compact = false,
  showBalance = true,
  showLegend = true,
}: {
  data: NutritionPoint[]
  height?: number
  compact?: boolean
  showBalance?: boolean
  showLegend?: boolean
}) {
  const gradientId = `consumed-${useId().replace(/[^a-zA-Z0-9]/g, '')}`

  return (
    <div className="w-full">
      <ResponsiveContainer width="100%" height={height}>
        <ComposedChart data={data} margin={{ top: 8, right: showBalance ? 4 : 8, left: -18, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#b7f04a" stopOpacity={0.95} />
              <stop offset="100%" stopColor="#b7f04a" stopOpacity={0.3} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.055)" vertical={false} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            minTickGap={compact ? 28 : 10}
            interval="preserveStartEnd"
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={52}
            tickFormatter={(value: number) => formatNumber(value)}
            domain={[0, (dataMax: number) => Math.ceil((Math.max(dataMax, 1) * 1.15) / 100) * 100]}
          />
          {showBalance ? <YAxis yAxisId="balance" orientation="right" hide domain={['auto', 'auto']} /> : null}
          <Tooltip
            content={<CalorieTooltip />}
            cursor={{ fill: 'rgba(255,255,255,0.035)' }}
          />
          {showLegend ? (
            <Legend
              verticalAlign="top"
              align="right"
              height={28}
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: 11, color: '#a1a1aa', paddingBottom: 4 }}
            />
          ) : null}
          <Bar
            dataKey="calories"
            name="Consumido"
            fill={`url(#${gradientId})`}
            radius={[6, 6, 2, 2]}
            maxBarSize={compact ? 18 : 28}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="ideal"
            name="Ideal"
            stroke="#34d399"
            strokeWidth={2.2}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0 }}
            isAnimationActive={false}
          />
          <Line
            type="monotone"
            dataKey="minimum"
            name="Mínimo"
            stroke="#fbbf24"
            strokeWidth={1.8}
            strokeDasharray="5 5"
            dot={false}
            activeDot={{ r: 3.5, strokeWidth: 0 }}
            isAnimationActive={false}
          />
          {showBalance ? (
            <Line
              type="monotone"
              dataKey="balance"
              name="Saldo (consumido − ideal)"
              stroke="#38bdf8"
              strokeWidth={1.6}
              strokeDasharray="2 4"
              dot={false}
              activeDot={{ r: 3.5, strokeWidth: 0 }}
              yAxisId="balance"
              isAnimationActive={false}
            />
          ) : null}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  )
}
