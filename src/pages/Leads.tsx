import { useEffect, useState, useRef } from 'react';
import { Plus, Search, Phone, Mail, DollarSign, Calendar as CalendarIcon, ListFilter, LayoutGrid, MoreVertical, TrendingUp, Target, Award, Eye, EyeOff, Bell, CheckCircle, Edit, Download, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Lead, LeadStatus, FollowUp, Domain, Comment } from '@/types';
import { toast } from 'sonner';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { format } from 'date-fns';
import { enGB } from 'date-fns/locale';
import { cn, capitalizeName, formatDateCustom } from '@/lib/utils';
import { ConfirmationDialog, useConfirmationDialog } from '@/components/ConfirmationDialog';
import { FilterPanel, FilterOption, FilterValues } from '@/components/FilterPanel';
import { ExportPanel } from '@/components/ExportPanel';
import { ImportLeadsDialog } from '@/components/ImportLeadsDialog';
import DomainSelectionDialog from '@/components/DomainSelectionDialog';
import api from '@/lib/api';
import { getSocket } from '@/lib/socket';
import { getCurrentUser, getPermissions } from '@/lib/mockData';

const statusColors: Record<LeadStatus, string> = {
  new: 'bg-blue-500/10 text-blue-500 border-blue-500/20',
  contacted: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20',
  dead: 'bg-gray-500/10 text-gray-500 border-gray-500/20',
  proposal_submitted: 'bg-purple-500/10 text-purple-500 border-purple-500/20',
  negotiation: 'bg-cyan-500/10 text-cyan-500 border-cyan-500/20',
  won: 'bg-success/10 text-success border-success/20',
  lost: 'bg-destructive/10 text-destructive border-destructive/20',
};

const countries = [
  'United States', 'United Kingdom', 'Canada', 'Australia', 'Germany',
  'France', 'India', 'Singapore', 'UAE', 'Netherlands', 'Other'
];

// Shared constants for status options
const statusOptions = [
  { value: 'new', label: 'New' },
  { value: 'contacted', label: 'Contacted' },
  { value: 'proposal_submitted', label: 'Proposal Submitted' },
  { value: 'negotiation', label: 'Negotiation' },
  { value: 'won', label: 'Won' },
  { value: 'dead', label: 'Dead' },
  // { value: 'lost', label: 'Lost' },
];

// Shared constants for lead source options
const leadSourceOptions = [
  { value: 'website', label: 'Website' },
  { value: 'referral', label: 'Referral' },
  { value: 'cold_call', label: 'Cold Call' },
  { value: 'linkedin', label: 'LinkedIn' },
  { value: 'email_marketing', label: 'Email Marketing' },
  { value: 'whatsapp', label: 'WhatsApp' },
  { value: 'trade_show', label: 'Trade Show' },
  { value: 'social_media', label: 'Social Media' },
  { value: 'event', label: 'Event' },
  { value: 'other', label: 'Other' },
];

// Filter options for Leads
const leadFilterOptions: FilterOption[] = [
  {
    key: 'status',
    label: 'Status',
    type: 'select',
    options: statusOptions,
  },
  {
    key: 'source',
    label: 'Lead Source',
    type: 'select',
    options: leadSourceOptions,
  },
  {
    key: 'country',
    label: 'Country',
    type: 'select',
    options: countries.map(country => ({ value: country, label: country })),
  },
  {
    key: 'domain',
    label: 'Domain',
    type: 'select',
    options: [], // Will be populated dynamically from domains state
  },
  {
    key: 'leadReceivedDateRange',
    label: 'Lead Received Date',
    type: 'daterange',
  },
];

const Leads = () => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [totalLeadsCount, setTotalLeadsCount] = useState<number>(0);
  const [apiStats, setApiStats] = useState<{ conversionRate: number; pipelineValue: number } | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'list' | 'kanban'>('list');
  const [isAddLeadOpen, setIsAddLeadOpen] = useState(false);
  const [isViewLeadOpen, setIsViewLeadOpen] = useState(false);
  const [isEditLeadOpen, setIsEditLeadOpen] = useState(false);
  const [isDomainSelectionOpen, setIsDomainSelectionOpen] = useState(false);
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null);
  const [selectedDomain, setSelectedDomain] = useState<Domain | null>(null);
  const [leadReceivedDate, setLeadReceivedDate] = useState<Date>();
  const [domains, setDomains] = useState<any[]>([]);
  const [hidePipelineValue, setHidePipelineValue] = useState(false);
  const [completedFollowUps, setCompletedFollowUps] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [addingComment, setAddingComment] = useState(false);
  const [addingFollowUp, setAddingFollowUp] = useState(false);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [isAddFollowUpOpen, setIsAddFollowUpOpen] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [editingComment, setEditingComment] = useState<string | null>(null);
  const [editCommentContent, setEditCommentContent] = useState('');

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const pageSize = 10;
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Confirmation dialog for lead deletion
  const {
    isOpen: isDeleteDialogOpen,
    config: deleteDialogConfig,
    openDialog: openDeleteDialog,
    closeDialog: closeDeleteDialog,
    handleConfirm: handleDeleteConfirm,
  } = useConfirmationDialog();

  // Filter state
  const [filtersVisible, setFiltersVisible] = useState(false);
  const [filterValues, setFilterValues] = useState<FilterValues>({
    search: '',
    status: 'all',
    source: 'all',
    country: 'all',
    domain: 'all',
    leadReceivedDateRange: null,
  });
  const [newFollowUp, setNewFollowUp] = useState({
    scheduledAt: '',
    notes: '',
    nextFollowUpAt: '',
  });
  const [newLead, setNewLead] = useState({
    clientName: '',
    contactName: '',
    email: '',
    phone: '',
    country: '',
    leadSource: 'website',
    status: 'new',
    estimatedValue: '',
    notes: '',
  });
  const [editLead, setEditLead] = useState({
    clientName: '',
    contactName: '',
    email: '',
    phone: '',
    country: '',
    leadSource: 'website',
    status: 'new',
    estimatedValue: '',
    notes: '',
    leadReceivedDate: '',
    domain: '',
  });

  const currentUser = getCurrentUser();
  const permissions = getPermissions();
  const hasAdminAccess = permissions['*'] === true || permissions['all'] === true;
  const canCreateLead = hasAdminAccess || permissions['leads.create'] === true;
  const canUpdateAnyLead = hasAdminAccess || permissions['leads.update'] === true;
  const canDeleteAnyLead = hasAdminAccess || permissions['leads.delete'] === true;

  const canEditLeadEntity = (lead: Lead) => {
    if (canUpdateAnyLead) return true;
    const userId = currentUser?.id;
    if (!userId) return false;
    return lead.account_manager_id === userId || lead.created_by === userId;
  };

  const canDeleteLeadEntity = (lead: Lead) => {
    if (canDeleteAnyLead) return true;
    const userId = currentUser?.id;
    if (!userId) return false;
    return lead.created_by === userId;
  };

  // Filter handlers
  const handleFilterChange = (key: string, value: any) => {
    setFilterValues(prev => ({ ...prev, [key]: value }));
    // Reset pagination and reload leads when filters change
    setCurrentPage(1);
    setHasMore(true);
    // Reload from page 1 to get fresh data with filters applied client-side
    loadLeads(1, false);
  };

  const handleFilterReset = () => {
    setFilterValues({
      search: '',
      status: 'all',
      source: 'all',
      country: 'all',
      domain: 'all',
      leadReceivedDateRange: null,
    });
    // Reset pagination and reload leads when filters are reset
    setCurrentPage(1);
    setHasMore(true);
    loadLeads(1, false);
  };

  // Export columns for Leads
  const leadExportColumns = [
    { key: 'client_name', label: 'Client Name' },
    { key: 'contact_name', label: 'Contact Name' },
    { key: 'email', label: 'Email' },
    { key: 'phone', label: 'Phone' },
    { key: 'country', label: 'Country' },
    { key: 'lead_source', label: 'Lead Source' },
    { key: 'domain', label: 'Domain', format: (value: any) => value?.displayName || '' },
    { key: 'lead_status', label: 'Status' },
    { key: 'estimated_value', label: 'Estimated Value', format: (value: number) => `$${(value || 0).toLocaleString()}` },
    { key: 'lead_received_date', label: 'Lead Received Date', format: (value: string) => value ? formatDateCustom(value) : '' },
    { key: 'next_action_at', label: 'Next Action', format: (value: string) => value ? formatDateCustom(value) : '' },
    { key: 'created_at', label: 'Created Date', format: (value: string) => formatDateCustom(value) },
    { key: 'account_manager', label: 'Account Manager', format: (value: any) => value?.name || '' },
  ];

  // Map API lead to UI lead shape
  const mapLead = (apiLead: any): Lead => {
    const domainId = apiLead.domain?._id || apiLead.domain;
    const domain_details = typeof apiLead.domain === 'object' && apiLead.domain !== null
      ? apiLead.domain
      : domains.find(d => d._id === domainId || d.id === domainId);

    return {
      id: apiLead._id,
      client_name: apiLead.clientName,
      contact_name: apiLead.contactName,
      email: apiLead.email,
      phone: apiLead.phone,
      country: apiLead.country,
      account_manager_id: apiLead.assignedTo?._id || apiLead.assignedTo,
      account_manager: apiLead.assignedTo,
      lead_status: apiLead.status,
      lead_source: apiLead.leadSource,
      estimated_value: apiLead.estimatedValue,
      lead_received_date: apiLead.leadReceivedDate,
      domain: domainId,
      domain_details,
      next_action_at: apiLead.nextActionAt,
      notes: apiLead.notes,
      created_by: apiLead.createdBy,
      created_at: apiLead.createdAt,
      updated_at: apiLead.updatedAt,
      archived: apiLead.archived || false,
    };
  };

  const loadLeads = async (page: number = 1, append: boolean = false) => {
    try {
      if (page === 1) {
        setLoading(true);
      } else {
        setLoadingMore(true);
      }

      const response = await api.getLeads({ page, limit: pageSize });
      if (response.success && response.data) {
        const leadsData = response.data.data || response.data;
        const newLeads = Array.isArray(leadsData) ? leadsData.map(mapLead) : [];

        if (append) {
          // Deduplicate leads by ID to prevent duplicates
          setLeads(prev => {
            const existingIds = new Set(prev.map(l => l.id));
            const uniqueNewLeads = newLeads.filter(l => !existingIds.has(l.id));
            return [...prev, ...uniqueNewLeads];
          });
        } else {
          setLeads(newLeads);
        }
        
        // Update total count from pagination info (always update when available)
        // The API returns pagination at the top level of the response
        const apiResponse = response as any;
        if (apiResponse.pagination?.total !== undefined) {
          setTotalLeadsCount(apiResponse.pagination.total);
        } else if (apiResponse.data?.pagination?.total !== undefined) {
          setTotalLeadsCount(apiResponse.data.pagination.total);
        }

        // Update stats from API response (only update on first page load, not when appending)
        if (!append && apiResponse.stats) {
          setApiStats({
            conversionRate: apiResponse.stats.conversionRate || 0,
            pipelineValue: apiResponse.stats.pipelineValue || 0
          });
        }

        // Check if there are more pages
        setHasMore(newLeads.length === pageSize);
        setCurrentPage(page);
      } else {
        if (!append) {
          setLeads([]);
        }
        setHasMore(false);
      }
    } catch (error: any) {
      console.error('Failed to fetch leads', error);
      toast.error(error.message || 'Failed to fetch leads');
      if (!append) {
        setLeads([]);
      }
      setHasMore(false);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  };

  const loadMoreLeads = async () => {
    if (!loadingMore && hasMore) {
      await loadLeads(currentPage + 1, true);
    }
  };

  const loadDomains = async () => {
    try {
      const response = await api.getDomains();
      if (response.success && Array.isArray(response.data)) {
        setDomains(response.data);
      }
    } catch (error: any) {
      console.error('Failed to load domains', error);
    }
  };

  // Re-map leads when domains are loaded to populate domain_details
  useEffect(() => {
    if (domains.length > 0 && leads.length > 0) {
      setLeads(prevLeads =>
        prevLeads.map(lead => {
          const domain_details = domains.find(d => d._id === lead.domain || d.id === lead.domain);
          return domain_details ? { ...lead, domain_details } : lead;
        })
      );
    }
  }, [domains]);

  // Create filter options with dynamic domain options
  const filterOptionsWithDomains: FilterOption[] = leadFilterOptions.map(option => {
    if (option.key === 'domain') {
      return {
        ...option,
        options: [
          // { value: 'all', label: 'All Domains' },
          ...domains.map(domain => ({
            value: domain._id || domain.id || '',
            label: domain.displayName || domain.name || 'Unknown'
          }))
        ]
      };
    }
    return option;
  });

  useEffect(() => {
    loadLeads();
    loadDomains();
    try {
      const socket = getSocket();
      const handler = (notif: any) => {
        if (!notif?.type) return;
        if (notif.type === 'lead_assigned' || notif.type === 'lead_updated') {
          loadLeads();
        }
      };
      socket.on('notification:new', handler);
      return () => {
        socket.off('notification:new', handler);
      };
    } catch (e) {
      console.error('Socket init error (leads):', e);
    }
  }, []);

  // Infinite scroll effect
  useEffect(() => {
    const handleScroll = () => {
      const container = scrollContainerRef.current;
      if (!container) return;

      const { scrollTop, scrollHeight, clientHeight } = container;
      const isNearBottom = scrollTop + clientHeight >= scrollHeight - 100; // 100px threshold

      if (isNearBottom && hasMore && !loadingMore && !loading) {
        loadMoreLeads();
      }
    };

    const container = scrollContainerRef.current;
    if (container) {
      container.addEventListener('scroll', handleScroll);
      return () => container.removeEventListener('scroll', handleScroll);
    }
  }, [hasMore, loadingMore, loading, currentPage]);

  const filteredLeads = leads.filter((lead) => {
    const matchesSearch = !filterValues.search ||
      lead.client_name.toLowerCase().includes(filterValues.search.toLowerCase()) ||
      lead.contact_name?.toLowerCase().includes(filterValues.search.toLowerCase()) ||
      lead.email?.toLowerCase().includes(filterValues.search.toLowerCase()) ||
      lead.phone?.toLowerCase().includes(filterValues.search.toLowerCase());

    const matchesStatus = filterValues.status === 'all' || lead.lead_status === filterValues.status;
    const matchesSource = filterValues.source === 'all' || lead.lead_source === filterValues.source;
    const matchesCountry = filterValues.country === 'all' || lead.country === filterValues.country;
    
    // Domain filtering - match by domain ID
    const matchesDomain = filterValues.domain === 'all' || 
      lead.domain === filterValues.domain || 
      (lead.domain_details && (lead.domain_details as any)._id === filterValues.domain) ||
      (lead.domain_details && (lead.domain_details as any).id === filterValues.domain);

    // Lead received date range filtering
    let matchesLeadReceivedDateRange = true;
    if (filterValues.leadReceivedDateRange?.start || filterValues.leadReceivedDateRange?.end) {
      if (lead.lead_received_date) {
        const leadReceivedDate = new Date(lead.lead_received_date);
        if (filterValues.leadReceivedDateRange.start) {
          matchesLeadReceivedDateRange = matchesLeadReceivedDateRange && leadReceivedDate >= new Date(filterValues.leadReceivedDateRange.start);
        }
        if (filterValues.leadReceivedDateRange.end) {
          matchesLeadReceivedDateRange = matchesLeadReceivedDateRange && leadReceivedDate <= new Date(filterValues.leadReceivedDateRange.end);
        }
      } else {
        matchesLeadReceivedDateRange = false; // If no lead received date but filter is set, exclude
      }
    }

    return matchesSearch && matchesStatus && matchesSource && matchesCountry && matchesDomain && matchesLeadReceivedDateRange && !lead.archived;
  });

  const groupedLeads = filteredLeads.reduce((acc, lead) => {
    if (!acc[lead.lead_status]) {
      acc[lead.lead_status] = [];
    }
    acc[lead.lead_status].push(lead);
    return acc;
  }, {} as Record<LeadStatus, Lead[]>);

  const handleAddLead = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    // Validate that domain is selected
    if (!selectedDomain) {
      toast.error('Please select a domain');
      setIsDomainSelectionOpen(true);
      return;
    }

    try {
      setLoading(true);
      const currentUser = JSON.parse(localStorage.getItem('user') || '{}');
      // Handle both _id (from API) and id (from mapped domain) formats
      const domainId = (selectedDomain as any)._id || (selectedDomain as any).id || selectedDomain.id;
      
      if (!domainId) {
        toast.error('Invalid domain selected. Please select a domain again.');
        setIsDomainSelectionOpen(true);
        return;
      }

      const payload = {
        clientName: newLead.clientName,
        contactName: capitalizeName(newLead.contactName),
        email: newLead.email,
        phone: newLead.phone,
        country: newLead.country,
        leadSource: newLead.leadSource,
        status: newLead.status as LeadStatus,
        estimatedValue: Number(newLead.estimatedValue) || 0,
        leadReceivedDate: leadReceivedDate ? leadReceivedDate.toISOString() : undefined,
        domain: domainId,
        notes: newLead.notes || undefined,
        assignedTo: currentUser?._id || currentUser?.id,
      };
      const response = await api.createLead(payload);
      if (response.success) {
        toast.success('Lead added successfully');
        setIsAddLeadOpen(false);
        setNewLead({
          clientName: '',
          contactName: '',
          email: '',
          phone: '',
          country: '',
          leadSource: 'website',
          status: 'new',
          estimatedValue: '',
          notes: '',
        });
        setLeadReceivedDate(undefined);
        setSelectedDomain(null);
        setCurrentPage(1);
        setHasMore(true);
        await loadLeads(1, false);
      } else {
        toast.error(response.message || 'Failed to add lead');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to add lead');
    } finally {
      setLoading(false);
    }
  };

  // Check if any filters are applied
  const hasFiltersApplied = filterValues.search !== '' ||
    filterValues.status !== 'all' ||
    filterValues.source !== 'all' ||
    filterValues.country !== 'all' ||
    filterValues.domain !== 'all' ||
    filterValues.leadReceivedDateRange !== null;

  // Use total count from API if available, otherwise fall back to loaded leads count
  const totalActiveLeads = totalLeadsCount > 0 ? totalLeadsCount : leads.filter(l => !l.archived).length;

  // Calculate stats: use API stats when no filters applied, calculate from filtered leads when filters applied
  const conversionRate = hasFiltersApplied
    ? (filteredLeads.length > 0
        ? ((filteredLeads.filter(l => !l.archived && l.lead_status === 'won').length / filteredLeads.length) * 100).toFixed(1)
        : '0.0')
    : (apiStats?.conversionRate?.toFixed(1) || '0.0');

  const pipelineValue = hasFiltersApplied
    ? filteredLeads.reduce((sum, lead) => sum + (lead.estimated_value || 0), 0)
    : (apiStats?.pipelineValue || 0);

  const leadsThisMonth = filteredLeads.filter(l => {
    const leadDate = new Date(l.created_at);
    const now = new Date();
    return leadDate.getMonth() === now.getMonth() && leadDate.getFullYear() === now.getFullYear();
  }).length;

  // Follow-up reminders - smart priority system per lead
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);

  // Get the most relevant follow-up for each lead based on priority
  const getRelevantFollowUpForLead = (lead: Lead) => {
    if (completedFollowUps.has(lead.id) || !lead.next_action_at || lead.archived) {
      return null;
    }

    const nextActionDate = new Date(lead.next_action_at);

    // Priority 1: Overdue follow-ups
    if (nextActionDate < today) {
      return { lead, type: 'overdue', date: nextActionDate };
    }

    // Priority 2: Today's follow-ups
    if (nextActionDate >= today && nextActionDate < tomorrow) {
      return { lead, type: 'today', date: nextActionDate };
    }

    // Priority 3: Next upcoming follow-up (only show if no overdue/today exists)
    return { lead, type: 'upcoming', date: nextActionDate };
  };

  const relevantFollowUps = leads
    .map(getRelevantFollowUpForLead)
    .filter(Boolean) as Array<{ lead: Lead; type: 'overdue' | 'today' | 'upcoming'; date: Date }>;

  const overdueFollowUps = relevantFollowUps
    .filter(item => item.type === 'overdue')
    .map(item => item.lead);

  const todayFollowUps = relevantFollowUps
    .filter(item => item.type === 'today')
    .map(item => item.lead);

  // Show upcoming follow-ups only if there are no overdue or today follow-ups
  const hasUrgentFollowUps = overdueFollowUps.length > 0 || todayFollowUps.length > 0;
  const upcomingFollowUps = hasUrgentFollowUps ? [] : relevantFollowUps
    .filter(item => item.type === 'upcoming')
    .sort((a, b) => a.date.getTime() - b.date.getTime()) // Show earliest upcoming first
    .slice(0, 5) // Limit to 5 upcoming to avoid clutter
    .map(item => item.lead);

  const handleMarkFollowUpComplete = async (leadId: string) => {
    try {
      // Find the most recent pending follow-up for this lead and complete it
      const lead = leads.find(l => l.id === leadId);
      if (!lead) {
        toast.error('Lead not found');
        return;
      }

      // Get follow-ups for this lead to find the most recent pending one
      const leadFollowUps = await api.getFollowUps(leadId);
      if (leadFollowUps.success && leadFollowUps.data) {
        const pendingFollowUps = leadFollowUps.data.filter((fu: any) => fu.status === 'scheduled');
        if (pendingFollowUps.length > 0) {
          // Complete the most recent pending follow-up
          const mostRecentFollowUp = pendingFollowUps.sort((a: any, b: any) =>
            new Date(b.scheduledAt).getTime() - new Date(a.scheduledAt).getTime()
          )[0];

          const response = await api.completeFollowUp(mostRecentFollowUp._id, {}, mostRecentFollowUp);

          if (response.success) {
            // Update the local leads state to reflect the change
            setLeads(prev => prev.map(lead =>
              lead.id === leadId
                ? { ...lead, next_action_at: null }
                : lead
            ));

            // Also update local completed follow-ups for immediate UI feedback
            setCompletedFollowUps(prev => new Set([...prev, leadId]));

            toast.success('Follow-up marked as completed');
            loadLeads(); // Refresh to update alerts
          } else {
            toast.error(response.message || 'Failed to mark follow-up as complete');
          }
        } else {
          // No pending follow-ups, just clear nextActionAt
          const response = await api.updateLead(leadId, {
            nextActionAt: null
          });

          if (response.success) {
            setLeads(prev => prev.map(lead =>
              lead.id === leadId
                ? { ...lead, next_action_at: null }
                : lead
            ));

            setCompletedFollowUps(prev => new Set([...prev, leadId]));

            toast.success('Follow-up marked as completed');
          } else {
            toast.error(response.message || 'Failed to mark follow-up as complete');
          }
        }
      } else {
        // Fallback: just clear nextActionAt
        const response = await api.updateLead(leadId, {
          nextActionAt: null
        });

        if (response.success) {
          setLeads(prev => prev.map(lead =>
            lead.id === leadId
              ? { ...lead, next_action_at: null }
              : lead
          ));

          setCompletedFollowUps(prev => new Set([...prev, leadId]));

          toast.success('Follow-up marked as completed');
        } else {
          toast.error(response.message || 'Failed to mark follow-up as complete');
        }
      }
    } catch (error: any) {
      console.error('Error marking follow-up complete:', error);
      toast.error(error.message || 'Failed to mark follow-up as complete');
    }
  };

  const handleStatusChange = async (leadId: string, value: LeadStatus) => {
    try {
      const lead = leads.find(l => l.id === leadId);
      await api.changeLeadStatus(leadId, value, lead ? { clientName: lead.client_name, status: value } : { status: value });
      setLeads(prev => prev.map(l => l.id === leadId ? { ...l, lead_status: value } : l));
      toast.success(`Status changed to ${value}`);
    } catch (error: any) {
      toast.error(error.message || 'Failed to update status');
    }
  };

  const handleDeleteLead = (lead: Lead) => {
    openDeleteDialog({
      title: 'Delete Lead',
      description: `Are you sure you want to delete the lead "${lead.client_name}"? This action cannot be undone and will permanently remove all associated data including follow-ups and notes.`,
      confirmText: 'Delete Lead',
      cancelText: 'Cancel',
      type: 'danger',
      onConfirm: async () => {
        try {
          setLoading(true);
          const response = await api.deleteLead(lead.id, { clientName: lead.client_name });
          if (response.success) {
            toast.success('Lead deleted successfully');
            setLeads(prev => prev.filter(l => l.id !== lead.id));
            await loadLeads(1, false); // Refresh leads and stats
          } else {
            toast.error(response.message || 'Failed to delete lead');
          }
        } catch (error: any) {
          toast.error(error.message || 'Failed to delete lead');
        } finally {
          setLoading(false);
        }
      },
    });
  };

  const openViewLead = async (lead: Lead) => {
    setSelectedLead(lead);
    setIsViewLeadOpen(true);
    await loadFollowUps(lead.id);
    await loadComments(lead.id);
  };

  const openEditLead = async (lead: Lead) => {
    setSelectedLead(lead);
    
    // Get the correct domain ID format for the select
    const domainId = lead.domain || (lead.domain_details as any)?._id || (lead.domain_details as any)?.id || '';
    
    setEditLead({
      clientName: lead.client_name,
      contactName: lead.contact_name || '',
      email: lead.email || '',
      phone: lead.phone || '',
      country: lead.country || '',
      leadSource: lead.lead_source || 'website',
      status: lead.lead_status,
      estimatedValue: String(lead.estimated_value || ''),
      notes: lead.notes || '',
      leadReceivedDate: lead.lead_received_date || '',
      domain: domainId,
    });
    setLeadReceivedDate(lead.lead_received_date ? new Date(lead.lead_received_date) : undefined);
    setIsEditLeadOpen(true);
    await loadFollowUps(lead.id);
  };

  const handleUpdateLead = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedLead) return;
    
    // Validate domain is selected
    if (!editLead.domain) {
      toast.error('Please select a domain');
      return;
    }

    try {
      setLoading(true);
      const payload: any = {
        clientName: capitalizeName(editLead.clientName),
        contactName: capitalizeName(editLead.contactName),
        email: editLead.email,
        phone: editLead.phone,
        country: editLead.country,
        leadSource: editLead.leadSource,
        status: editLead.status,
        estimatedValue: Number(editLead.estimatedValue) || 0,
        leadReceivedDate: leadReceivedDate ? leadReceivedDate.toISOString() : undefined,
        domain: editLead.domain,
        notes: editLead.notes || undefined,
      };
      const response = await api.updateLead(selectedLead.id, payload, {
        clientName: selectedLead.client_name,
        contactName: selectedLead.contact_name,
        email: selectedLead.email,
        phone: selectedLead.phone,
        country: selectedLead.country,
        leadSource: selectedLead.lead_source,
        status: selectedLead.lead_status,
        estimatedValue: selectedLead.estimated_value,
        notes: selectedLead.notes,
      });
      if (response.success) {
        toast.success('Lead updated successfully');
        setIsEditLeadOpen(false);
        setSelectedLead(null);
        setCurrentPage(1);
        setHasMore(true);
        await loadLeads(1, false);
      } else {
        toast.error(response.message || 'Failed to update lead');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to update lead');
    } finally {
      setLoading(false);
    }
  };

  // Follow-up functions
  const loadFollowUps = async (leadId: string) => {
    try {
      const response = await api.getFollowUps(leadId);
      if (response.success && Array.isArray(response.data)) {
        const mappedFollowUps = response.data.map((fu: any) => ({
          id: fu._id,
          lead_id: fu.leadId,
          scheduled_at: fu.scheduledAt,
          completed_at: fu.completedAt,
          status: fu.status,
          notes: fu.notes,
          outcome: fu.outcome,
          next_follow_up_at: fu.nextFollowUpAt,
          created_by: fu.createdBy?._id || fu.createdBy,
          created_by_user: fu.createdBy,
          completed_by: fu.completedBy?._id || fu.completedBy,
          completed_by_user: fu.completedBy,
          created_at: fu.createdAt,
          updated_at: fu.updatedAt,
        }));
        setFollowUps(mappedFollowUps);
      }
    } catch (error: any) {
      console.error('Failed to load follow-ups', error);
    }
  };

  // Comment functions
  const loadComments = async (leadId: string) => {
    try {
      const response = await api.getComments(leadId);
      if (response.success && Array.isArray(response.data)) {
        setComments(response.data);
      }
    } catch (error: any) {
      console.error('Failed to load comments', error);
    }
  };

  const handleAddComment = async () => {
    if (!selectedLead || !newComment.trim() || addingComment) return;

    try {
      setAddingComment(true);
      const response = await api.createComment(selectedLead.id, newComment.trim());
      if (response.success) {
        setNewComment('');
        await loadComments(selectedLead.id);

        // Auto-change status to "contacted" if it's currently "new"
        const statusChanged = selectedLead.lead_status === 'new';
        if (statusChanged) {
          const updateResponse = await api.updateLead(selectedLead.id, { status: 'contacted' });
          if (updateResponse.success) {
            // Update the lead in the local state
            setLeads(prev => prev.map(lead =>
              lead.id === selectedLead.id
                ? { ...lead, lead_status: 'contacted' }
                : lead
            ));
            // Also update the selectedLead state
            setSelectedLead({ ...selectedLead, lead_status: 'contacted' });
          }
        }
        
        // Show single toast message
        toast.success(statusChanged ? 'Comment added successfully. Lead status changed to Contacted.' : 'Comment added successfully');
      } else {
        toast.error(response.message || 'Failed to add comment');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to add comment');
    } finally {
      setAddingComment(false);
    }
  };

  const handleEditComment = (comment: Comment) => {
    setEditingComment(comment.id);
    setEditCommentContent(comment.content);
  };

  const handleUpdateComment = async () => {
    if (!editingComment || !editCommentContent.trim()) return;

    try {
      const response = await api.updateComment(editingComment, editCommentContent.trim());
      if (response.success) {
        setEditingComment(null);
        setEditCommentContent('');
        if (selectedLead) {
          await loadComments(selectedLead.id);
        }
        toast.success('Comment updated successfully');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to update comment');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    try {
      const response = await api.deleteComment(commentId);
      if (response.success) {
        if (selectedLead) {
          await loadComments(selectedLead.id);
        }
        toast.success('Comment deleted successfully');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete comment');
    }
  };

  const handleCreateFollowUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedLead || addingFollowUp) return;

    try {
      setAddingFollowUp(true);
      const response = await api.createFollowUp(selectedLead.id, {
        scheduledAt: newFollowUp.scheduledAt,
        notes: newFollowUp.notes,
        nextFollowUpAt: newFollowUp.nextFollowUpAt || undefined,
      });

      if (response.success) {
        // Update the lead's nextActionAt to match the scheduled follow-up date
        // This ensures the follow-up appears in reminders and list UI
        // Also auto-change status to "contacted" if it's currently "new"
        const updatePayload: any = {
          nextActionAt: newFollowUp.scheduledAt
        };

        const statusChanged = selectedLead.lead_status === 'new';
        if (statusChanged) {
          updatePayload.status = 'contacted';
        }

        const updateResponse = await api.updateLead(selectedLead.id, updatePayload);

        if (updateResponse.success) {
          // Update local state
          if (statusChanged) {
            setLeads(prev => prev.map(lead =>
              lead.id === selectedLead.id
                ? { ...lead, lead_status: 'contacted' }
                : lead
            ));
            setSelectedLead({ ...selectedLead, lead_status: 'contacted' });
          }
          
          // Remove from completed follow-ups since we now have a new active follow-up
          setCompletedFollowUps(prev => {
            const newSet = new Set(prev);
            newSet.delete(selectedLead.id);
            return newSet;
          });

          // Show single toast message
          toast.success(statusChanged ? 'Follow-up created successfully. Lead status changed to Contacted.' : 'Follow-up created successfully');
          setNewFollowUp({ scheduledAt: '', notes: '', nextFollowUpAt: '' });
          setIsAddFollowUpOpen(false);
          await loadFollowUps(selectedLead.id);
          // Update local lead state without refreshing all leads (prevents alert banner from showing)
          setLeads(prev => prev.map(lead =>
            lead.id === selectedLead.id
              ? { ...lead, next_action_at: newFollowUp.scheduledAt }
              : lead
          ));
        } else {
          toast.error('Follow-up created but failed to update lead reminder');
        }
      } else {
        toast.error(response.message || 'Failed to create follow-up');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to create follow-up');
    } finally {
      setAddingFollowUp(false);
    }
  };

  const handleCompleteFollowUp = async (followUpId: string, outcome?: string, nextFollowUpAt?: string) => {
    try {
      setLoading(true);
      const followUp = followUps.find(fu => fu.id === followUpId);
      const response = await api.completeFollowUp(followUpId, {
        outcome,
        nextFollowUpAt: nextFollowUpAt || undefined,
      }, followUp ? {
        scheduledAt: followUp.scheduled_at,
        outcome,
        nextFollowUpAt: nextFollowUpAt
      } : undefined);

      if (response.success) {
        toast.success('Follow-up completed successfully');
        if (selectedLead) {
          loadFollowUps(selectedLead.id);
        }
        loadLeads(); // Refresh leads to update any alerts
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to complete follow-up');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteFollowUp = async (followUpId: string) => {
    if (!confirm('Are you sure you want to delete this follow-up? This action cannot be undone.')) {
      return;
    }

    try {
      setLoading(true);
      const followUp = followUps.find(fu => fu.id === followUpId);
      const response = await api.deleteFollowUp(followUpId, followUp ? {
        scheduledAt: followUp.scheduled_at
      } : undefined);

      if (response.success) {
        toast.success('Follow-up deleted successfully');
        if (selectedLead) {
          loadFollowUps(selectedLead.id);
        }
        loadLeads(); // Refresh leads to update any alerts
      } else {
        toast.error(response.message || 'Failed to delete follow-up');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to delete follow-up');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Sales Leads</h1>
          <p className="text-muted-foreground mt-1">
            Track and manage your sales pipeline
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* Import Leads Dialog */}
          <ImportLeadsDialog />
          {canCreateLead && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setFiltersVisible(!filtersVisible)}
              >
                <ListFilter className="h-4 w-4 mr-2" />
                {filtersVisible ? 'Hide' : 'Show'} Filters
              </Button>
              <Button onClick={() => setIsDomainSelectionOpen(true)}>
                <Plus className="h-4 w-4 mr-2" />
                Add Lead
              </Button>
            </div>
          )}
        </div>
      </div>

      {/* Add Lead Dialog */}
      {canCreateLead && (
        <Dialog open={isAddLeadOpen} onOpenChange={setIsAddLeadOpen}>
          <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle>Add New Lead</DialogTitle>
                </DialogHeader>
                <form onSubmit={handleAddLead} className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="client_name">Client Name</Label>
                      <Input
                        id="client_name"
                        placeholder="Enter client name"
                        required
                        value={newLead.clientName}
                        onChange={(e) => setNewLead(prev => ({ ...prev, clientName: e.target.value }))}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="contact_person">Contact Person</Label>
                      <Input
                        id="contact_person"
                        placeholder="Enter contact name"
                        value={newLead.contactName}
                        onChange={(e) => setNewLead(prev => ({ ...prev, contactName: e.target.value }))}
                      />
                    </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                <Label htmlFor="contact_email">Email</Label>
                <Input
                  id="contact_email"
                  type="email"
                  placeholder="email@example.com"
                  required
                  value={newLead.email}
                  onChange={(e) => setNewLead(prev => ({ ...prev, email: e.target.value }))}
                />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contact_phone">Phone</Label>
                <Input
                  id="contact_phone"
                  placeholder="+1 (555) 000-0000"
                  value={newLead.phone}
                  onChange={(e) => setNewLead(prev => ({ ...prev, phone: e.target.value }))}
                />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="country">Country</Label>
                  <Select
                    required
                    value={newLead.country}
                    onValueChange={(v) => setNewLead(prev => ({ ...prev, country: v }))}
                  >
                    <SelectTrigger id="country">
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent>
                      {countries.map((country) => (
                        <SelectItem key={country} value={country}>
                          {country}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label htmlFor="source">Lead Source</Label>
                  <Select
                    required
                    value={newLead.leadSource}
                    onValueChange={(v) => setNewLead(prev => ({ ...prev, leadSource: v }))}
                  >
                    <SelectTrigger id="source">
                      <SelectValue placeholder="Select source" />
                    </SelectTrigger>
                    <SelectContent>
                      {leadSourceOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {selectedDomain ? (
                <div className="bg-primary/5 border border-primary/20 rounded-lg p-3">
                  <div className="flex items-center gap-2 text-sm">
                    <div className={`w-3 h-3 rounded-full bg-${selectedDomain.color}-500`} />
                    <span className="font-medium">Domain:</span>
                    <span>{selectedDomain.displayName}</span>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-auto h-6 px-2 text-xs"
                      onClick={() => setIsDomainSelectionOpen(true)}
                    >
                      Change
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="bg-muted/50 border border-dashed border-muted-foreground/30 rounded-lg p-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <span>No domain selected</span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-7 px-3 text-xs"
                      onClick={() => setIsDomainSelectionOpen(true)}
                    >
                      Select Domain
                    </Button>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                <Label htmlFor="estimated_value">Estimated Value ($)</Label>
                <Input
                  id="estimated_value"
                  type="number"
                  placeholder="50000"
                  value={newLead.estimatedValue}
                  onChange={(e) => setNewLead(prev => ({ ...prev, estimatedValue: e.target.value }))}
                  required
                />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="status">Status</Label>
                <Select
                  required
                  value={newLead.status}
                  onValueChange={(v) => setNewLead(prev => ({ ...prev, status: v }))}
                >
                    <SelectTrigger id="status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">New</SelectItem>
                      <SelectItem value="contacted">Contacted</SelectItem>
                      
                      <SelectItem value="proposal_submitted">Proposal Submitted</SelectItem>
                      <SelectItem value="negotiation">Negotiation</SelectItem>
                      <SelectItem value="won">Won</SelectItem>
                      <SelectItem value="dead">Dead</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="lead_received_date">Lead Received Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id="lead_received_date"
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !leadReceivedDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {leadReceivedDate ? format(leadReceivedDate, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={leadReceivedDate}
                      onSelect={setLeadReceivedDate}
                      initialFocus
                      className="pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>
              </div>


              <div className="space-y-2">
                <Label htmlFor="notes">Notes</Label>
                <Textarea
                  id="notes"
                  placeholder="Enter any additional notes..."
                  rows={3}
                  value={newLead.notes}
                  onChange={(e) => setNewLead(prev => ({ ...prev, notes: e.target.value }))}
                />
              </div>


              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsAddLeadOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Adding...' : 'Add Lead'}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}

      {/* Analytics Section */}



      {/* Analytics Section */}
      <div className="grid gap-4 md:grid-cols-4">
        <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/10 border-blue-500/20 hover:shadow-lg transition-all">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Leads This Month
              </CardTitle>
              <div className="p-2 bg-blue-500/20 rounded-lg">
                <TrendingUp className="h-5 w-5 text-blue-600" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-blue-600">{leadsThisMonth}</div>
            <p className="text-xs text-muted-foreground mt-1">New leads in current month</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-500/10 to-green-600/10 border-green-500/20 hover:shadow-lg transition-all">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Conversion Rate
              </CardTitle>
              <div className="p-2 bg-green-500/20 rounded-lg">
                <Target className="h-5 w-5 text-green-600" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600">{conversionRate}%</div>
            <p className="text-xs text-muted-foreground mt-1">Won deals / Total leads</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-500/10 to-purple-600/10 border-purple-500/20 hover:shadow-lg transition-all">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Pipeline Value
              </CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setHidePipelineValue(!hidePipelineValue)}
                >
                  {hidePipelineValue ? (
                    <EyeOff className="h-4 w-4 text-purple-600" />
                  ) : (
                    <Eye className="h-4 w-4 text-purple-600" />
                  )}
                </Button>
                <div className="p-2 bg-purple-500/20 rounded-lg">
                  <DollarSign className="h-5 w-5 text-purple-600" />
                </div>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-purple-600">
              {hidePipelineValue ? '•••••' : `$${(pipelineValue / 1000).toFixed(0)}K`}
            </div>
            <p className="text-xs text-muted-foreground mt-1">Total estimated value</p>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-orange-500/10 to-orange-600/10 border-orange-500/20 hover:shadow-lg transition-all">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm font-medium text-muted-foreground">
                Total Leads
              </CardTitle>
              <div className="p-2 bg-orange-500/20 rounded-lg">
                <Award className="h-5 w-5 text-orange-600" />
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-orange-600">{totalActiveLeads}</div>
            <p className="text-xs text-muted-foreground mt-1">Active leads in pipeline</p>
          </CardContent>
        </Card>
      </div>

      {/* Filter Panel - Only visible when filtersVisible is true */}
      {filtersVisible && (
        <FilterPanel
          filters={filterOptionsWithDomains}
          values={filterValues}
          onChange={handleFilterChange}
          onReset={handleFilterReset}
          isOpen={filtersVisible}
          onToggle={() => setFiltersVisible(!filtersVisible)}
          className="mb-6"
        />
      )}

      {/* Overdue Follow-up Reminders Section */}
      {overdueFollowUps.length > 0 && (
        <Card className="bg-gradient-to-br from-red-500/10 to-red-600/10 border-red-500/20">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-red-600" />
              <CardTitle className="text-red-600">Overdue Follow-ups</CardTitle>
            </div>
            <p className="text-sm text-muted-foreground">
              Leads that missed their follow-up dates
            </p>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {overdueFollowUps.map((lead) => (
                <Card key={lead.id} className="hover:shadow-md transition-shadow border-red-200/50">
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-3">
                          <h4 className="font-semibold">{lead.client_name}</h4>
                          <Badge className={statusColors[lead.lead_status]}>
                            {lead.lead_status.replace('_', ' ')}
                          </Badge>
                          <Badge variant="destructive" className="text-xs">
                            Overdue
                          </Badge>
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-sm text-muted-foreground">
                          <div className="flex items-center">
                            <Phone className="h-3 w-3 mr-1" />
                            {lead.phone || 'N/A'}
                          </div>
                          <div className="flex items-center">
                            <Mail className="h-3 w-3 mr-1" />
                            {lead.email || 'N/A'}
                          </div>
                          <div className="flex items-center">
                            <CalendarIcon className="h-3 w-3 mr-1" />
                            Next Action: {lead.next_action_at ? formatDateCustom(lead.next_action_at) : 'N/A'}
                          </div>
                          <div className="flex items-center">
                            <DollarSign className="h-3 w-3 mr-1" />
                            ${(lead.estimated_value || 0).toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-4">
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-green-500/30 text-green-600 hover:bg-green-500/10"
                          onClick={() => handleMarkFollowUpComplete(lead.id)}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Mark Complete
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => openViewLead(lead)}>
                          <Eye className="h-4 w-4 mr-2" />
                          View
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label="More actions">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {canEditLeadEntity(lead) && (
                              <DropdownMenuItem onClick={() => openEditLead(lead)}>
                                Edit Lead
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'contacted')}>
                              Mark as Contacted
                            </DropdownMenuItem>

                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'proposal_submitted')}>
                              Move to Proposal Submitted
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'negotiation')}>
                              Move to Negotiation
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'won')}>
                              Mark as Won
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'dead')}>
                              Mark as Dead
                            </DropdownMenuItem>
                            {canDeleteLeadEntity(lead) && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => handleDeleteLead(lead)}
                                  className="text-destructive focus:text-destructive"
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Delete Lead
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Today's Follow-up Reminders Section */}
      {todayFollowUps.length > 0 && (
        <Card className="bg-gradient-to-br from-amber-500/10 to-orange-500/10 border-amber-500/20">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-amber-600" />
              <CardTitle className="text-amber-600">Today's Follow-ups</CardTitle>
            </div>
            <p className="text-sm text-muted-foreground">
              Leads that need follow-up today
            </p>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {todayFollowUps.map((lead) => (
                <Card key={lead.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-3">
                          <h4 className="font-semibold">{lead.client_name}</h4>
                          <Badge className={statusColors[lead.lead_status]}>
                            {lead.lead_status.replace('_', ' ')}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-sm text-muted-foreground">
                          <div className="flex items-center">
                            <Phone className="h-3 w-3 mr-1" />
                            {lead.phone || 'N/A'}
                          </div>
                          <div className="flex items-center">
                            <Mail className="h-3 w-3 mr-1" />
                            {lead.email || 'N/A'}
                          </div>
                          <div className="flex items-center">
                            <CalendarIcon className="h-3 w-3 mr-1" />
                            Next Action: {lead.next_action_at ? formatDateCustom(lead.next_action_at) : 'N/A'}
                          </div>
                          <div className="flex items-center">
                            <DollarSign className="h-3 w-3 mr-1" />
                            ${(lead.estimated_value || 0).toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 ml-4">
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-green-500/30 text-green-600 hover:bg-green-500/10"
                          onClick={() => handleMarkFollowUpComplete(lead.id)}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Mark Complete
                        </Button>
                        {/* <Button variant="outline" size="sm" onClick={() => openViewLead(lead)}>
                          <Eye className="h-4 w-4 mr-2" />
                          View
                        </Button> */}
                        {/* <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label="More actions">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {canEditLeadEntity(lead) && (
                              <DropdownMenuItem onClick={() => openEditLead(lead)}>
                                Edit Lead
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'contacted')}>
                              Mark as Contacted
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'dead')}>
                              Mark as Dead
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'proposal_submitted')}>
                              Move to Proposal Submitted
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'negotiation')}>
                              Move to Negotiation
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'won')}>
                              Mark as Won
                            </DropdownMenuItem>
                            {canDeleteLeadEntity(lead) && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => handleDeleteLead(lead)}
                                  className="text-destructive focus:text-destructive"
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Delete Lead
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu> */}
                      </div>
                      <div className="flex items-center gap-2 ml-4">
                        <Button variant="outline" size="sm" onClick={() => openViewLead(lead)}>
                          <Eye className="h-4 w-4 mr-2" />
                          View
                        </Button>
                        {canEditLeadEntity(lead) && (
                          <Button variant="outline" size="sm" onClick={() => openEditLead(lead)}>
                            <Edit className="h-4 w-4 mr-2" />
                            Edit
                          </Button>
                        )}
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label="More actions">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => openViewLead(lead)}>
                              View Details
                            </DropdownMenuItem>
                            {canEditLeadEntity(lead) && (
                              <DropdownMenuItem onClick={() => openEditLead(lead)}>
                                Edit Lead
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'contacted')}>
                              Mark as Contacted
                            </DropdownMenuItem>

                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'proposal_submitted')}>
                              Move to Proposal Submitted
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'negotiation')}>
                              Move to Negotiation
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'won')}>
                              Mark as Won
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'dead')}>
                              Mark as Dead
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleMarkFollowUpComplete(lead.id)}
                              className="text-green-600 focus:text-green-600"
                            >
                              <CheckCircle className="h-4 w-4 mr-2" />
                              Mark Follow-up Complete
                            </DropdownMenuItem>
                            {canDeleteLeadEntity(lead) && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => handleDeleteLead(lead)}
                                  className="text-destructive focus:text-destructive"
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Delete Lead
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Upcoming Follow-up Reminders Section */}
      {upcomingFollowUps.length > 0 && (
        <Card className="bg-gradient-to-br from-blue-500/10 to-blue-600/10 border-blue-500/20">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-blue-600" />
              <CardTitle className="text-blue-600">Upcoming Follow-ups</CardTitle>
            </div>
            <p className="text-sm text-muted-foreground">
              Next scheduled follow-ups
            </p>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {upcomingFollowUps.map((lead) => (
                <Card key={lead.id} className="hover:shadow-md transition-shadow">
                  <CardContent className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-3">
                          <h4 className="font-semibold">{lead.client_name}</h4>
                          <Badge className={statusColors[lead.lead_status]}>
                            {lead.lead_status.replace('_', ' ')}
                          </Badge>
                        </div>
                        <div className="grid grid-cols-2 gap-3 text-sm text-muted-foreground">
                          <div className="flex items-center">
                            <Phone className="h-3 w-3 mr-1" />
                            {lead.phone || 'N/A'}
                          </div>
                          <div className="flex items-center">
                            <Mail className="h-3 w-3 mr-1" />
                            {lead.email || 'N/A'}
                          </div>
                          <div className="flex items-center">
                            <CalendarIcon className="h-3 w-3 mr-1" />
                            Next Action: {lead.next_action_at ? formatDateCustom(lead.next_action_at) : 'N/A'}
                          </div>
                          <div className="flex items-center">
                            <DollarSign className="h-3 w-3 mr-1" />
                            ${(lead.estimated_value || 0).toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="border-green-500/30 text-green-600 hover:bg-green-500/10"
                          onClick={() => handleMarkFollowUpComplete(lead.id)}
                        >
                          <CheckCircle className="h-4 w-4 mr-1" />
                          Mark Complete
                        </Button>
                        <Button variant="outline" size="sm" onClick={() => openViewLead(lead)}>
                          <Eye className="h-4 w-4 mr-2" />
                          View
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label="More actions">
                              <MoreVertical className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            {canEditLeadEntity(lead) && (
                              <DropdownMenuItem onClick={() => openEditLead(lead)}>
                                <Edit className="h-4 w-4 mr-2" />
                                Edit Lead
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'contacted')}>
                              Mark as Contacted
                            </DropdownMenuItem>

                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'proposal_submitted')}>
                              Move to Proposal Submitted
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'negotiation')}>
                              Move to Negotiation
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'won')}>
                              Mark as Won
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'dead')}>
                              Mark as Dead
                            </DropdownMenuItem>
                            {canDeleteLeadEntity(lead) && (
                              <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                  onClick={() => handleDeleteLead(lead)}
                                  className="text-destructive focus:text-destructive"
                                >
                                  <Trash2 className="h-4 w-4 mr-2" />
                                  Delete Lead
                                </DropdownMenuItem>
                              </>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-4">
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search by client name, contact, or email..."
                  value={filterValues.search || ''}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>
            <div className="flex items-center gap-2">
              <ExportPanel
                data={filteredLeads}
                columns={leadExportColumns}
                filename="leads"
                title="Export Leads"
              />
              <Tabs value={viewMode} onValueChange={(v) => setViewMode(v as 'list' | 'kanban')}>
                <TabsList>
                  <TabsTrigger value="list">
                    <ListFilter className="h-4 w-4 mr-2" />
                    List
                  </TabsTrigger>
                  <TabsTrigger value="kanban">
                    <LayoutGrid className="h-4 w-4 mr-2" />
                    Kanban
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>
          </div>
        </CardHeader>
        <CardContent
          ref={scrollContainerRef}
          className="max-h-[70vh] overflow-y-auto"
        >
          {loading ? (
            <div className="text-center py-8 text-muted-foreground">Loading leads...</div>
          ) : viewMode === 'list' ? (
            <div className="space-y-4">
              {filteredLeads.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  No leads found
                </div>
              ) : (
                filteredLeads.map((lead) => {
                  const followUpDate = lead.next_action_at ? new Date(lead.next_action_at) : null;
                  const today = new Date();
                  today.setHours(0, 0, 0, 0);
                  const isOverdue = !!followUpDate && followUpDate < today && lead.lead_status !== 'won' && lead.lead_status !== 'lost';

                  return (
                    <Card key={lead.id} className="hover:shadow-md transition-shadow border-muted/60">
                      <CardContent className="p-4 sm:p-5">
                        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <h3 className="font-semibold text-lg truncate">{lead.client_name}</h3>
                                  <Badge className={statusColors[lead.lead_status]}>
                                    {lead.lead_status.replace('_', ' ')}
                                  </Badge>
                                  {lead.domain_details && typeof lead.domain_details === 'object' && lead.domain_details.displayName && (
                                    <Badge variant="outline" className="text-xs">
                                      {lead.domain_details.displayName}
                                    </Badge>
                                  )}
                                  {followUpDate && (
                                    <Badge
                                      variant="outline"
                                      className={isOverdue ? 'border-destructive/40 text-destructive bg-destructive/5' : 'border-muted-foreground/25'}
                                    >
                                      <CalendarIcon className="h-3.5 w-3.5 mr-1" />
                                      {isOverdue ? 'Overdue:' : 'Follow-up:'} {formatDateCustom(followUpDate)}
                                    </Badge>
                                  )}
                                </div>
                                {lead.contact_name && (
                                  <p className="text-sm text-muted-foreground mt-1">
                                    Contact: <span className="text-foreground/90 font-medium">{lead.contact_name}</span>
                                  </p>
                                )}
                              </div>

                              <div className="flex items-center gap-2">
                                <Button variant="outline" size="sm" onClick={() => openViewLead(lead)}>
                                  <Eye className="h-4 w-4 mr-2" />
                                  View
                                </Button>
                                {canEditLeadEntity(lead) && (
                                  <Button variant="outline" size="sm" onClick={() => openEditLead(lead)}>
                                    <Edit className="h-4 w-4 mr-2" />
                                    Edit
                                  </Button>
                                )}
                                <DropdownMenu>
                                  <DropdownMenuTrigger asChild>
                                    <Button variant="ghost" size="icon" aria-label="More actions">
                                      <MoreVertical className="h-4 w-4" />
                                    </Button>
                                  </DropdownMenuTrigger>
                                  <DropdownMenuContent align="end">
                                    <DropdownMenuItem onClick={() => openViewLead(lead)}>
                                      View Details
                                    </DropdownMenuItem>
                                    {canEditLeadEntity(lead) && (
                                      <DropdownMenuItem onClick={() => openEditLead(lead)}>
                                        Edit Lead
                                      </DropdownMenuItem>
                                    )}
                                    <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'contacted')}>
                                      Mark as Contacted
                                    </DropdownMenuItem>

                                    <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'proposal_submitted')}>
                                      Move to Proposal Submitted
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'negotiation')}>
                                      Move to Negotiation
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'won')}>
                                      Mark as Won
                                    </DropdownMenuItem>
                                    <DropdownMenuItem onClick={() => handleStatusChange(lead.id, 'dead')}>
                                      Mark as Dead
                                    </DropdownMenuItem>
                                    {canDeleteLeadEntity(lead) && (
                                      <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem
                                          onClick={() => handleDeleteLead(lead)}
                                          className="text-destructive focus:text-destructive"
                                        >
                                          <Trash2 className="h-4 w-4 mr-2" />
                                          Delete Lead
                                        </DropdownMenuItem>
                                      </>
                                    )}
                                  </DropdownMenuContent>
                                </DropdownMenu>
                              </div>
                            </div>

                            <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-sm">
                              <div className="flex items-center text-muted-foreground">
                                <Phone className="h-4 w-4 mr-2" />
                                <span className="truncate">{lead.phone || 'N/A'}</span>
                              </div>
                              <div className="flex items-center text-muted-foreground">
                                <Mail className="h-4 w-4 mr-2" />
                                <span className="truncate">{lead.email || 'N/A'}</span>
                              </div>
                              <div className="flex items-center text-muted-foreground">
                                <DollarSign className="h-4 w-4 mr-2" />
                                ${(lead.estimated_value || 0).toLocaleString()}
                              </div>
                              <div className="flex items-center text-muted-foreground">
                                <span className="truncate">Source: {lead.lead_source || 'N/A'}</span>
                              </div>
                            </div>
                          </div>

                          <div className="sm:pl-4 sm:border-l sm:border-muted/60 text-sm text-muted-foreground">
                            <div className="space-y-1">
                              <div>
                                <span className="font-medium text-foreground/80">Owner:</span>{' '}
                                {lead.account_manager?.name || '—'}
                              </div>
                              <div>
                                <span className="font-medium text-foreground/80">Lead Received:</span>{' '}
                                {lead.lead_received_date ? formatDateCustom(lead.lead_received_date) : '—'}
                              </div>
                              <div>
                                {/* <span className="font-medium text-foreground/80">Created:</span>{' '} */}
                                {/* {lead.created_at ? formatDateCustom(lead.created_at) : '—'} */}
                              </div>
                            </div>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })
              )}
              {loadingMore && (
                <div className="text-center py-4 text-muted-foreground">
                  Loading more leads...
                </div>
              )}
            </div>
          ) : (
            <div className="flex gap-4 overflow-x-auto pb-4">
              {Object.entries(groupedLeads).map(([status, statusLeads]) => (
                <div key={status} className="flex-shrink-0 w-80">
                  <div className="mb-4">
                    <h3 className="font-semibold mb-1">
                      {status.replace('_', ' ').toUpperCase()}
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      {statusLeads.length} {statusLeads.length === 1 ? 'lead' : 'leads'}
                    </p>
                  </div>
                  <div className="space-y-3">
                    {statusLeads.map((lead) => (
                      <Card key={lead.id} className="hover:shadow-md transition-shadow">
                        <CardContent className="p-4">
                          <h4 className="font-semibold mb-2">{lead.client_name}</h4>
                          <div className="space-y-2 text-sm">
                            <div className="flex items-center text-muted-foreground">
                              <DollarSign className="h-3 w-3 mr-1" />
                              ${(lead.estimated_value || 0).toLocaleString()}
                            </div>
                            <div className="text-muted-foreground">
                              Source: {lead.lead_source || 'N/A'}
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Lead Dialog */}
      <Dialog open={isViewLeadOpen} onOpenChange={(open) => {
        setIsViewLeadOpen(open);
        if (!open) setSelectedLead(null);
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Lead Details</DialogTitle>
          </DialogHeader>
          {!selectedLead ? (
            <div className="py-6 text-center text-muted-foreground">No lead selected</div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-muted-foreground">Client</p>
                  <p className="text-lg font-semibold">{selectedLead.client_name}</p>
                </div>
                <Badge className={statusColors[selectedLead.lead_status]}>
                  {selectedLead.lead_status.replace('_', ' ')}
                </Badge>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <Label className="text-muted-foreground">Contact Person</Label>
                  <p className="font-medium">{selectedLead.contact_name || 'N/A'}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Country</Label>
                  <p className="font-medium">{selectedLead.country || 'N/A'}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Email</Label>
                  <p className="font-medium">{selectedLead.email || 'N/A'}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Phone</Label>
                  <p className="font-medium">{selectedLead.phone || 'N/A'}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Lead Source</Label>
                  <p className="font-medium">{selectedLead.lead_source || 'N/A'}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Domain</Label>
                  <p className="font-medium">{selectedLead.domain_details?.displayName || 'N/A'}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Estimated Value</Label>
                  <p className="font-medium">${(selectedLead.estimated_value || 0).toLocaleString()}</p>
                </div>
                <div>
                  <Label className="text-muted-foreground">Lead Received Date</Label>
                  <p className="font-medium">
                    {selectedLead.lead_received_date ? formatDateCustom(selectedLead.lead_received_date) : 'N/A'}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-muted-foreground">Next Follow-up</Label>
                  <p className="font-medium">
                    {selectedLead.next_action_at ? formatDateCustom(selectedLead.next_action_at) : 'N/A'}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <Label className="text-muted-foreground">Notes</Label>
                  <p className="whitespace-pre-wrap text-sm">{selectedLead.notes || '—'}</p>
                </div>
              </div>

              {/* Follow-ups Section */}
              <div className="border-t pt-4">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-lg font-semibold">Follow-ups</h3>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => setIsAddFollowUpOpen(true)}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Add Follow-up
                  </Button>
                </div>

                {followUps.length === 0 ? (
                  <div className="text-center py-6 text-muted-foreground">
                    No follow-ups yet. Create your first follow-up to track this lead.
                  </div>
                ) : (
                  <div className="space-y-3 max-h-60 overflow-y-auto">
                    {followUps
                      .sort((a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime())
                      .map((followUp) => (
                        <div key={followUp.id} className="border rounded-lg p-3 space-y-2">
                          <div className="flex items-start justify-between">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <Badge
                                  variant={followUp.status === 'completed' ? 'default' : followUp.status === 'overdue' ? 'destructive' : 'secondary'}
                                  className="text-xs"
                                >
                                  {followUp.status === 'completed' ? (
                                    <CheckCircle className="h-3 w-3 mr-1" />
                                  ) : null}
                                  {followUp.status.replace('_', ' ')}
                                </Badge>
                                <span className="text-sm text-muted-foreground">
                                  {formatDateCustom(followUp.scheduled_at)}
                                </span>
                              </div>
                              <p className="text-sm">{followUp.notes}</p>
                              {followUp.outcome && (
                                <p className="text-sm text-muted-foreground mt-1">
                                  <strong>Outcome:</strong> {followUp.outcome}
                                </p>
                              )}
                              {followUp.next_follow_up_at && (
                                <p className="text-sm text-muted-foreground">
                                  <strong>Next follow-up:</strong> {formatDateCustom(followUp.next_follow_up_at)}
                                </p>
                              )}
                            </div>
                            <div className="flex gap-2">
                              {/* {followUp.status === 'scheduled' && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={() => handleCompleteFollowUp(followUp.id)}
                                >
                                  Mark Complete
                                </Button>
                              )} */}
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                className="text-destructive hover:text-destructive"
                                onClick={() => handleDeleteFollowUp(followUp.id)}
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </div>
                        </div>
                      ))}
                  </div>
                )}
              </div>

              {/* Timeline Section */}
              <div className="border-t pt-4">
                <div className="mb-3">
                  <h3 className="text-lg font-semibold">Timeline</h3>
                </div>

                {/* Add Comment */}
                <div className="mb-4">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Add a comment..."
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      onKeyPress={(e) => e.key === 'Enter' && handleAddComment()}
                      className="flex-1"
                    />
                    <Button
                      onClick={handleAddComment}
                      disabled={!newComment.trim() || addingComment}
                      size="sm"
                      variant="outline"
                    >
                      <Plus className="h-4 w-4 mr-1" />
                      {addingComment ? 'Adding...' : 'Add'}
                    </Button>
                  </div>
                </div>

                {/* Comments Timeline */}
                <div className="space-y-3 max-h-96 overflow-y-auto">
                  {/* Lead Created Event */}
                  <div className="flex gap-3">
                    <div className="flex flex-col items-center pt-1">
                      <div className="w-2 h-2 bg-muted-foreground rounded-full"></div>
                      {comments.length > 0 && <div className="w-px h-full bg-border mt-2"></div>}
                    </div>
                    <div className="flex-1 pb-2">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-medium">Lead Created</span>
                          <span className="text-xs text-muted-foreground">
                            {formatDateCustom(selectedLead.created_at)}
                          </span>
                        </div>
                        <p className="text-sm text-muted-foreground">
                          Lead "{selectedLead.client_name}" was created
                          {selectedLead.domain_details && (
                            <span> for domain {selectedLead.domain_details.displayName}</span>
                          )}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Comment Events */}
                  {comments
                    .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
                    .map((comment, index) => (
                      <div key={comment.id} className="flex gap-3">
                        <div className="flex flex-col items-center pt-1">
                          <div className="w-2 h-2 bg-muted-foreground rounded-full"></div>
                          {index < comments.length - 1 && (
                            <div className="w-px h-full bg-border mt-2"></div>
                          )}
                        </div>
                        <div className="flex-1 pb-2">
                          {editingComment === comment.id ? (
                            <div className="space-y-2">
                              <Input
                                value={editCommentContent}
                                onChange={(e) => setEditCommentContent(e.target.value)}
                                className="w-full"
                                placeholder="Edit comment..."
                              />
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  onClick={handleUpdateComment}
                                  disabled={!editCommentContent.trim()}
                                >
                                  Save
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    setEditingComment(null);
                                    setEditCommentContent('');
                                  }}
                                >
                                  Cancel
                                </Button>
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="text-sm font-medium">
                                  {comment.user?.name || 'Unknown User'}
                                </span>
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-muted-foreground">
                                    {formatDateCustom(comment.created_at)}
                                  </span>
                                  <div className="flex gap-1">
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => handleEditComment(comment)}
                                      className="h-6 px-2 text-xs"
                                    >
                                      Edit
                                    </Button>
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => handleDeleteComment(comment.id)}
                                      className="h-6 px-2 text-xs text-destructive hover:text-destructive"
                                    >
                                      Delete
                                    </Button>
                                  </div>
                                </div>
                              </div>
                              <p className="text-sm">{comment.content}</p>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}

                  {comments.length === 0 && followUps.length === 0 && (
                    <div className="text-center py-8 text-muted-foreground text-sm">
                      No activity yet. Add your first comment above.
                    </div>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsViewLeadOpen(false)}>
                  Close
                </Button>
                <Button type="button" onClick={() => {
                  // switch to edit from view
                  setIsViewLeadOpen(false);
                  openEditLead(selectedLead);
                }}>
                  Edit
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* Edit Lead Dialog */}
      <Dialog open={isEditLeadOpen} onOpenChange={(open) => {
        setIsEditLeadOpen(open);
        if (!open) {
          setSelectedLead(null);
          setLeadReceivedDate(undefined);
        }
      }}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Edit Lead</DialogTitle>
          </DialogHeader>
          {!selectedLead ? (
            <div className="py-6 text-center text-muted-foreground">No lead selected</div>
          ) : (
            <form onSubmit={handleUpdateLead} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_client_name">Client Name</Label>
                  <Input
                    id="edit_client_name"
                    required
                    value={editLead.clientName}
                    onChange={(e) => setEditLead(prev => ({ ...prev, clientName: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit_contact_person">Contact Person</Label>
                  <Input
                    id="edit_contact_person"
                    value={editLead.contactName}
                    onChange={(e) => setEditLead(prev => ({ ...prev, contactName: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_contact_email">Email</Label>
                  <Input
                    id="edit_contact_email"
                    type="email"
                    required
                    value={editLead.email}
                    onChange={(e) => setEditLead(prev => ({ ...prev, email: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit_contact_phone">Phone</Label>
                  <Input
                    id="edit_contact_phone"
                    value={editLead.phone}
                    onChange={(e) => setEditLead(prev => ({ ...prev, phone: e.target.value }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_country">Country</Label>
                  <Select
                    value={editLead.country}
                    onValueChange={(v) => setEditLead(prev => ({ ...prev, country: v }))}
                  >
                    <SelectTrigger id="edit_country">
                      <SelectValue placeholder="Select country" />
                    </SelectTrigger>
                    <SelectContent>
                      {countries.map((country) => (
                        <SelectItem key={country} value={country}>
                          {country}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_source">Lead Source</Label>
                  <Select
                    value={editLead.leadSource}
                    onValueChange={(v) => setEditLead(prev => ({ ...prev, leadSource: v }))}
                  >
                    <SelectTrigger id="edit_source">
                      <SelectValue placeholder="Select source" />
                    </SelectTrigger>
                    <SelectContent>
                      {leadSourceOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit_domain">Domain</Label>
                <Select
                  value={editLead.domain}
                  onValueChange={(v) => setEditLead(prev => ({ ...prev, domain: v }))}
                >
                  <SelectTrigger id="edit_domain">
                    <SelectValue placeholder="Select domain" />
                  </SelectTrigger>
                  <SelectContent>
                    {domains.map((domain) => {
                      const domainId = (domain as any)._id || domain.id;
                      return (
                        <SelectItem key={domainId} value={domainId}>
                          <div className="flex items-center gap-2">
                            <div
                              className={`w-3 h-3 rounded-full bg-${domain.color}-500`}
                            />
                            {domain.displayName}
                          </div>
                        </SelectItem>
                      );
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_estimated_value">Estimated Value ($)</Label>
                  <Input
                    id="edit_estimated_value"
                    type="number"
                    required
                    value={editLead.estimatedValue}
                    onChange={(e) => setEditLead(prev => ({ ...prev, estimatedValue: e.target.value }))}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit_status">Status</Label>
                  <Select
                    value={editLead.status}
                    onValueChange={(v) => setEditLead(prev => ({ ...prev, status: v }))}
                  >
                    <SelectTrigger id="edit_status">
                      <SelectValue placeholder="Select status" />
                    </SelectTrigger>
                    <SelectContent>
                      {statusOptions.map((option) => (
                        <SelectItem key={option.value} value={option.value}>
                          {option.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="edit_lead_received_date">Lead Received Date</Label>
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id="edit_lead_received_date"
                      variant="outline"
                      className={cn(
                        "w-full justify-start text-left font-normal",
                        !leadReceivedDate && "text-muted-foreground"
                      )}
                    >
                      <CalendarIcon className="mr-2 h-4 w-4" />
                      {leadReceivedDate ? format(leadReceivedDate, "PPP") : <span>Pick a date</span>}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      selected={leadReceivedDate}
                      onSelect={setLeadReceivedDate}
                      initialFocus
                      className="pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>
              </div>


              <div className="space-y-2">
                <Label htmlFor="edit_notes">Notes</Label>
                <Textarea
                  id="edit_notes"
                  rows={4}
                  value={editLead.notes}
                  onChange={(e) => setEditLead(prev => ({ ...prev, notes: e.target.value }))}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setIsEditLeadOpen(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Saving...' : 'Save Changes'}
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Add Follow-up Dialog */}
      <Dialog open={isAddFollowUpOpen} onOpenChange={setIsAddFollowUpOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add Follow-up</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateFollowUp} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="followup_date">Follow-up Date & Time</Label>
              <Input
                id="followup_date"
                type="datetime-local"
                required
                value={newFollowUp.scheduledAt}
                onChange={(e) => setNewFollowUp(prev => ({ ...prev, scheduledAt: e.target.value }))}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="followup_notes">Notes & Action Items</Label>
              <Textarea
                id="followup_notes"
                rows={4}
                required
                placeholder="What needs to be done in this follow-up? Include specific action items, questions to ask, or goals to achieve."
                value={newFollowUp.notes}
                onChange={(e) => setNewFollowUp(prev => ({ ...prev, notes: e.target.value }))}
              />
            </div>

            {/* <div className="space-y-2">
              <Label htmlFor="next_followup_date">Next Follow-up (Optional)</Label>
              <Input
                id="next_followup_date"
                type="datetime-local"
                value={newFollowUp.nextFollowUpAt}
                onChange={(e) => setNewFollowUp(prev => ({ ...prev, nextFollowUpAt: e.target.value }))}
              />
            </div> */}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setIsAddFollowUpOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={addingFollowUp}>
                {addingFollowUp ? 'Creating...' : 'Create Follow-up'}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Lead Confirmation Dialog */}
      <ConfirmationDialog
        isOpen={isDeleteDialogOpen}
        onClose={closeDeleteDialog}
        onConfirm={handleDeleteConfirm}
        title={deleteDialogConfig?.title || ''}
        description={deleteDialogConfig?.description || ''}
        confirmText={deleteDialogConfig?.confirmText}
        cancelText={deleteDialogConfig?.cancelText}
        type={deleteDialogConfig?.type}
        isLoading={loading}
      />

      {/* Domain Selection Dialog */}
      <DomainSelectionDialog
        isOpen={isDomainSelectionOpen}
        onClose={() => setIsDomainSelectionOpen(false)}
        onDomainSelect={(domain) => {
          setSelectedDomain(domain);
          setIsDomainSelectionOpen(false);
          setIsAddLeadOpen(true);
        }}
      />
    </div>
  );
};

export default Leads;
