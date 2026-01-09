import { useEffect, useState } from 'react';
import { DollarSign, TrendingUp, TrendingDown, FileText } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import api from '@/lib/api';
import { toast } from 'sonner';

interface MonthlyItem {
  monthLabel: string;
  revenue: number;
  expenses: number;
}

interface ProjectRevenueItem {
  id: string;
  projectCode: string;
  name: string;
  clientName: string;
  contractValue: number;
  status: string;
}

interface InvoiceItem {
  _id: string;
  invoiceNumber: string;
  clientName: string;
  amount: number;
  status: 'paid' | 'pending' | 'overdue';
  issueDate?: string;
}

const Financials = () => {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [totalRevenue, setTotalRevenue] = useState(0);
  const [activeProjectsRevenue, setActiveProjectsRevenue] = useState(0);
  const [monthlyData, setMonthlyData] = useState<MonthlyItem[]>([]);
  const [projectBreakdown, setProjectBreakdown] = useState<ProjectRevenueItem[]>([]);
  const [invoices, setInvoices] = useState<InvoiceItem[]>([]);

  useEffect(() => {
    const loadFinancials = async () => {
      try {
        setLoading(true);
        setError(null);

        const [overviewRes, invoicesRes] = await Promise.all([
          api.getFinancialOverview(),
          api.getFinancialInvoices({ limit: 5 }),
        ]);

        if (overviewRes.success && overviewRes.data) {
          setTotalRevenue(overviewRes.data.totalRevenue || 0);
          setActiveProjectsRevenue(overviewRes.data.activeProjectsRevenue || 0);
          setMonthlyData(overviewRes.data.monthly || []);
          setProjectBreakdown(overviewRes.data.projectBreakdown || []);
        }

        if (invoicesRes.success && Array.isArray(invoicesRes.data)) {
          setInvoices(
            invoicesRes.data.map((inv: any) => ({
              _id: inv._id,
              invoiceNumber: inv.invoiceNumber,
              clientName: inv.clientName,
              amount: inv.amount,
              status: inv.status,
              issueDate: inv.issueDate,
            })),
          );
        } else {
          setInvoices([]);
        }
      } catch (err: any) {
        console.error('Failed to load financials', err);
        setError(err.message || 'Failed to load financials');
        toast.error(err.message || 'Failed to load financials');
      } finally {
        setLoading(false);
      }
    };

    loadFinancials();
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Financials</h1>
        <p className="text-muted-foreground mt-1">
          Overview of revenue, expenses, and invoices
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Total Revenue
            </CardTitle>
            <div className="p-2 rounded-lg bg-primary/10">
              <DollarSign className="h-4 w-4 text-primary" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading ? '—' : `$${totalRevenue.toLocaleString()}`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-success">+23%</span> from last month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Active Projects
            </CardTitle>
            <div className="p-2 rounded-lg bg-success/10">
              <TrendingUp className="h-4 w-4 text-success" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading ? '—' : `$${activeProjectsRevenue.toLocaleString()}`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Active projects revenue
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Monthly Expenses
            </CardTitle>
            <div className="p-2 rounded-lg bg-chart-5/10">
              <TrendingDown className="h-4 w-4 text-chart-5" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading && monthlyData.length === 0
                ? '—'
                : `$${(monthlyData[monthlyData.length - 1]?.expenses || 0).toLocaleString()}`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-chart-5">+8%</span> from last month
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">
              Net Profit
            </CardTitle>
            <div className="p-2 rounded-lg bg-success/10">
              <DollarSign className="h-4 w-4 text-success" />
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {loading && monthlyData.length === 0
                ? '—'
                : (() => {
                    const last = monthlyData[monthlyData.length - 1];
                    if (!last) return '—';
                    const profit = last.revenue - last.expenses;
                    return `$${profit.toLocaleString()}`;
                  })()}
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              <span className="text-success">+15%</span> margin
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
              <CardTitle>Monthly Overview</CardTitle>
            <CardDescription>Revenue vs Expenses (Last 6 months)</CardDescription>
          </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {monthlyData.map((data) => {
                  const profit = data.revenue - data.expenses;
                  const margin = data.revenue > 0 ? (profit / data.revenue) * 100 : 0;
                  return (
                    <div key={data.monthLabel} className="space-y-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">{data.monthLabel}</span>
                      <div className="flex items-center gap-4">
                        <span className="text-success">
                          ${data.revenue.toLocaleString()}
                        </span>
                        <span className="text-muted-foreground">
                          ${data.expenses.toLocaleString()}
                        </span>
                        <Badge variant="outline" className="text-xs">
                          {margin.toFixed(1)}%
                        </Badge>
                      </div>
                    </div>
                    <Progress value={margin} />
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
              <CardTitle>Recent Invoices</CardTitle>
            <CardDescription>Latest billing and payment status</CardDescription>
          </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {invoices.map((invoice) => (
                  <div
                    key={invoice._id}
                    className="flex items-center justify-between p-4 border rounded-lg"
                  >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-primary/10">
                      <FileText className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <p className="font-medium">{invoice.invoiceNumber}</p>
                      <p className="text-sm text-muted-foreground">
                        {invoice.clientName}
                      </p>
                    </div>
                  </div>
                  <div className="text-right space-y-1">
                    <p className="font-semibold">
                      ${invoice.amount.toLocaleString()}
                    </p>
                    <Badge
                      variant={
                        invoice.status === 'paid'
                          ? 'default'
                          : invoice.status === 'pending'
                          ? 'secondary'
                          : 'destructive'
                      }
                    >
                      {invoice.status}
                    </Badge>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Project Revenue Breakdown</CardTitle>
          <CardDescription>Revenue by project</CardDescription>
        </CardHeader>
            <CardContent>
              <div className="space-y-4">
                {projectBreakdown.map((project) => {
                  const percentage =
                    totalRevenue > 0
                      ? (project.contractValue / totalRevenue) * 100
                      : 0;
                  return (
                    <div key={project.id} className="space-y-2">
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <Badge variant="outline">{project.projectCode}</Badge>
                      <span className="font-medium">{project.name}</span>
                    </div>
                      <span className="font-semibold">
                        ${project.contractValue.toLocaleString()}
                      </span>
                  </div>
                  <Progress value={percentage} />
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default Financials;