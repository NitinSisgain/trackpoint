import { useState } from 'react';
import { X, Calendar, Filter, ChevronDown, ChevronUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Calendar as CalendarComponent } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

export interface FilterOption {
  key: string;
  label: string;
  type: 'text' | 'select' | 'date' | 'daterange';
  options?: { value: string; label: string }[];
  placeholder?: string;
}

export interface FilterValues {
  [key: string]: any;
}

interface FilterPanelProps {
  filters: FilterOption[];
  values: FilterValues;
  onChange: (key: string, value: any) => void;
  onReset: () => void;
  isOpen: boolean;
  onToggle: () => void;
  className?: string;
}

export const FilterPanel = ({
  filters,
  values,
  onChange,
  onReset,
  isOpen,
  onToggle,
  className,
}: FilterPanelProps) => {
  const [datePickerOpen, setDatePickerOpen] = useState<string | null>(null);

  const handleDateSelect = (key: string, date: Date | undefined) => {
    onChange(key, date);
    setDatePickerOpen(null);
  };

  const renderFilterInput = (filter: FilterOption) => {
    const value = values[filter.key];

    switch (filter.type) {
      case 'text':
        return (
          <Input
            placeholder={filter.placeholder || `Search ${filter.label.toLowerCase()}`}
            value={value || ''}
            onChange={(e) => onChange(filter.key, e.target.value)}
            className="h-9"
          />
        );

      case 'select':
        return (
          <Select
            value={value || 'all'}
            onValueChange={(val) => onChange(filter.key, val)}
          >
            <SelectTrigger className="h-9">
              <SelectValue placeholder={`Select ${filter.label.toLowerCase()}`} />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All {filter.label}</SelectItem>
              {filter.options?.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        );

      case 'date':
        return (
          <Popover
            open={datePickerOpen === filter.key}
            onOpenChange={(open) => setDatePickerOpen(open ? filter.key : null)}
          >
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                className={cn(
                  'h-9 justify-start text-left font-normal w-full',
                  !value && 'text-muted-foreground'
                )}
              >
                <Calendar className="mr-2 h-4 w-4" />
                {value ? format(new Date(value), 'PPP') : `Select ${filter.label.toLowerCase()}`}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <CalendarComponent
                mode="single"
                selected={value ? new Date(value) : undefined}
                onSelect={(date) => handleDateSelect(filter.key, date)}
                initialFocus
              />
            </PopoverContent>
          </Popover>
        );

      case 'daterange': {
        const startDate = value?.start;
        const endDate = value?.end;

        const quickRanges = [
          { label: 'Last 7 days', value: 'last_week' },
          { label: 'Last 30 days', value: 'last_month' },
          { label: 'Last 3 months', value: 'last_3_months' },
          { label: 'Last 6 months', value: 'last_6_months' },
          { label: 'Last 180 days', value: 'last_180_days' },
          { label: 'This year', value: 'this_year' },
        ];

        const applyQuickRange = (range: string) => {
          const now = new Date();
          let start: Date;
          let end: Date = now;

          switch (range) {
            case 'last_week':
              start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
              break;
            case 'last_month':
              start = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
              break;
            case 'last_3_months':
              start = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
              break;
            case 'last_6_months':
              start = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
              break;
            case 'last_180_days':
              start = new Date(now.getTime() - 180 * 24 * 60 * 60 * 1000);
              break;
            case 'this_year':
              start = new Date(now.getFullYear(), 0, 1);
              break;
            default:
              return;
          }

          onChange(filter.key, { start, end });
        };

        return (
          <div className="grid grid-cols-12 gap-2 items-end">
            {/* Quick select */}
            <div className="col-span-4">
              <Label className="text-xs text-muted-foreground opacity-0">
                Quick
              </Label>
              <Select onValueChange={applyQuickRange}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue placeholder="Quick select..." />
                </SelectTrigger>
                <SelectContent>
                  {quickRanges.map((range) => (
                    <SelectItem key={range.value} value={range.value}>
                      {range.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {/* Start date */}
            <div className="col-span-4">
              <Label className="text-xs text-muted-foreground">Start</Label>
              <Popover
                open={datePickerOpen === `${filter.key}-start`}
                onOpenChange={(open) =>
                  setDatePickerOpen(open ? `${filter.key}-start` : null)
                }
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'h-8 justify-start text-left font-normal w-full text-xs',
                      !startDate && 'text-muted-foreground'
                    )}
                  >
                    <Calendar className="mr-1 h-3 w-3" />
                    {startDate ? format(new Date(startDate), 'PP') : 'Start'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={startDate ? new Date(startDate) : undefined}
                    onSelect={(date) => {
                      const currentRange = value || {};
                      onChange(filter.key, { ...currentRange, start: date });
                      setDatePickerOpen(null);
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>

            {/* End date */}
            <div className="col-span-4">
              <Label className="text-xs text-muted-foreground">End</Label>
              <Popover
                open={datePickerOpen === `${filter.key}-end`}
                onOpenChange={(open) =>
                  setDatePickerOpen(open ? `${filter.key}-end` : null)
                }
              >
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className={cn(
                      'h-8 justify-start text-left font-normal w-full text-xs',
                      !endDate && 'text-muted-foreground'
                    )}
                  >
                    <Calendar className="mr-1 h-3 w-3" />
                    {endDate ? format(new Date(endDate), 'PP') : 'End'}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="w-auto p-0" align="start">
                  <CalendarComponent
                    mode="single"
                    selected={endDate ? new Date(endDate) : undefined}
                    onSelect={(date) => {
                      const currentRange = value || {};
                      onChange(filter.key, { ...currentRange, end: date });
                      setDatePickerOpen(null);
                    }}
                    initialFocus
                  />
                </PopoverContent>
              </Popover>
            </div>
          </div>
        );
      }

      default:
        return null;
    }
  };

  return (
    <Collapsible open={isOpen} onOpenChange={onToggle}>
      <div className={cn('border rounded-lg', className)}>
        <CollapsibleTrigger asChild>
          <Button
            variant="ghost"
            className="w-full justify-between px-4 py-3 h-auto font-medium"
          >
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4" />
              Filters
            </div>
            {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </Button>
        </CollapsibleTrigger>

        <CollapsibleContent>
          <div className="px-4 pb-4 space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
{filters.map((filter) => (
  <div
    key={filter.key}
    className={cn(
      "space-y-2",
      filter.type === "daterange" && "col-span-1 md:col-span-2 lg:col-span-3"
    )}
  >
    <Label className="text-sm font-medium">{filter.label}</Label>
    {renderFilterInput(filter)}
  </div>
))}

            </div>

            <div className="flex justify-end gap-2 pt-2 border-t">
              <Button
                variant="outline"
                size="sm"
                onClick={onReset}
                className="h-8"
              >
                <X className="h-3 w-3 mr-1" />
                Reset
              </Button>
            </div>
          </div>
        </CollapsibleContent>
      </div>
    </Collapsible>
  );
};
