import { useEffect, useState } from 'react';
import { Plus, Search, Edit, Trash2, MoreVertical, Globe } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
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
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Label } from '@/components/ui/label';
import { ConfirmationDialog, useConfirmationDialog } from '@/components/ConfirmationDialog';
import { toast } from 'sonner';
import api from '@/lib/api';
import { Domain } from '@/types';

const colorOptions = [
  { value: 'purple', label: 'Purple' },
  { value: 'blue', label: 'Blue' },
  { value: 'amber', label: 'Amber' },
  { value: 'indigo', label: 'Indigo' },
  { value: 'green', label: 'Green' },
  { value: 'red', label: 'Red' },
  { value: 'orange', label: 'Orange' },
  { value: 'pink', label: 'Pink' },
];

const getColorClasses = (color: string) => {
  const colorMap: Record<string, { bg: string; text: string }> = {
    purple: { bg: 'bg-purple-500/10', text: 'text-purple-600' },
    blue: { bg: 'bg-blue-500/10', text: 'text-blue-600' },
    amber: { bg: 'bg-amber-500/10', text: 'text-amber-600' },
    indigo: { bg: 'bg-indigo-500/10', text: 'text-indigo-600' },
    green: { bg: 'bg-green-500/10', text: 'text-green-600' },
    red: { bg: 'bg-red-500/10', text: 'text-red-600' },
    orange: { bg: 'bg-orange-500/10', text: 'text-orange-600' },
    pink: { bg: 'bg-pink-500/10', text: 'text-pink-600' },
  };
  return colorMap[color] || colorMap.indigo;
};

const Domains = () => {
  const [domains, setDomains] = useState<Domain[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [isAddDomainOpen, setIsAddDomainOpen] = useState(false);
  const [isEditDomainOpen, setIsEditDomainOpen] = useState(false);
  const [selectedDomain, setSelectedDomain] = useState<Domain | null>(null);

  const [newDomain, setNewDomain] = useState({
    name: '',
    displayName: '',
    color: 'indigo',
  });

  const [editDomain, setEditDomain] = useState({
    name: '',
    displayName: '',
    color: 'indigo',
  });

  const {
    isOpen: isDeleteDialogOpen,
    config: deleteDialogConfig,
    openDialog: openDeleteDialog,
    closeDialog: closeDeleteDialog,
    handleConfirm: handleDeleteConfirm,
  } = useConfirmationDialog();

  const loadDomains = async () => {
    try {
      setLoading(true);
      const response = await api.getDomains();
      if (response.success && Array.isArray(response.data)) {
        setDomains(response.data);
      } else {
        setDomains([]);
      }
    } catch (error: any) {
      console.error('Failed to fetch domains', error);
      toast.error(error.message || 'Failed to fetch domains');
      setDomains([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDomains();
  }, []);

  const filteredDomains = domains.filter(
    (domain) =>
      domain.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      domain.displayName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleAddDomain = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setLoading(true);
      const response = await api.createDomain(newDomain);
      if (response.success) {
        toast.success('Domain added successfully');
        setIsAddDomainOpen(false);
        setNewDomain({ name: '', displayName: '', color: 'indigo' });
        await loadDomains();
      } else {
        toast.error(response.message || 'Failed to add domain');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to add domain');
    } finally {
      setLoading(false);
    }
  };

  const openEditDomain = (domain: Domain) => {
    setSelectedDomain(domain);
    setEditDomain({
      name: domain.name,
      displayName: domain.displayName,
      color: domain.color,
    });
    setIsEditDomainOpen(true);
  };

  const handleUpdateDomain = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedDomain) return;

    try {
      setLoading(true);
      const response = await api.updateDomain(selectedDomain.id, editDomain);
      if (response.success) {
        toast.success('Domain updated successfully');
        setIsEditDomainOpen(false);
        setSelectedDomain(null);
        await loadDomains();
      } else {
        toast.error(response.message || 'Failed to update domain');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to update domain');
    } finally {
      setLoading(false);
    }
  };

  const handleDeleteDomain = (domain: Domain) => {
    openDeleteDialog({
      title: 'Delete Domain',
      description: `Are you sure you want to delete the domain "${domain.displayName}"? This action cannot be undone and may affect existing leads.`,
      confirmText: 'Delete Domain',
      cancelText: 'Cancel',
      type: 'danger',
      onConfirm: async () => {
        try {
          setLoading(true);
          const response = await api.deleteDomain(domain.id);
          if (response.success) {
            toast.success('Domain deleted successfully');
            await loadDomains();
          } else {
            toast.error(response.message || 'Failed to delete domain');
          }
        } catch (error: any) {
          toast.error(error.message || 'Failed to delete domain');
        } finally {
          setLoading(false);
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Domains</h1>
        <p className="text-muted-foreground mt-1">
          Manage domain configurations for your leads
        </p>
      </div>

      {/* Add Domain Dialog */}
      <Dialog open={isAddDomainOpen} onOpenChange={setIsAddDomainOpen}>
        <DialogTrigger asChild>
          <div style={{ display: 'none' }} />
        </DialogTrigger>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Add New Domain</DialogTitle>
          </DialogHeader>

          <form onSubmit={handleAddDomain} className="space-y-4">
            <div className="space-y-2">
              <Label>Domain Name</Label>
              <Input
                required
                value={newDomain.name}
                onChange={(e) =>
                  setNewDomain((p) => ({ ...p, name: e.target.value }))
                }
              />
            </div>

            <div className="space-y-2">
              <Label>Display Name</Label>
              <Input
                required
                value={newDomain.displayName}
                onChange={(e) =>
                  setNewDomain((p) => ({ ...p, displayName: e.target.value }))
                }
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="outline" type="button" onClick={() => setIsAddDomainOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Add Domain</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Search domains..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="pl-9"
        />
      </div>

      {/* Domain List */}
      <Card>
        <CardHeader>
          <CardTitle>Domain List</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8">Loading domains...</div>
          ) : filteredDomains.length === 0 ? (
            <div className="text-center py-8">
              {searchTerm ? 'No domains found' : 'No domains added'}
            </div>
          ) : (
            <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredDomains.map((domain) => {
                const colorClasses = getColorClasses(domain.color);
                return (
                  <Card key={domain.id} className="hover:shadow-md transition-shadow">
                    <CardContent className="p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-3 flex-1 min-w-0">
                          <div className={`h-10 w-10 rounded-lg ${colorClasses.bg} flex items-center justify-center flex-shrink-0`}>
                            <Globe className={`h-5 w-5 ${colorClasses.text}`} />
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-base truncate">{domain.displayName}</h3>
                            <p className="text-sm text-muted-foreground truncate">{domain.name}</p>
                            {domain.isDefault && (
                              <span className="inline-block mt-1 text-xs px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                                Default
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-1 flex-shrink-0">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8"
                            onClick={() => openEditDomain(domain)}
                            title="Edit domain"
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          {!domain.isDefault && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-destructive hover:text-destructive"
                              onClick={() => handleDeleteDomain(domain)}
                              title="Delete domain"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}

              <Card
                className="border-dashed border-2 cursor-pointer"
                onClick={() => setIsAddDomainOpen(true)}
              >
                <CardContent className="flex items-center justify-center h-full">
                  <Plus className="mr-2" /> Add Domain
                </CardContent>
              </Card>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit Domain Dialog */}
      <Dialog open={isEditDomainOpen} onOpenChange={setIsEditDomainOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Domain</DialogTitle>
          </DialogHeader>

          {selectedDomain && (
            <form onSubmit={handleUpdateDomain} className="space-y-4">
              <div className="space-y-2">
                <Label>Domain Name</Label>
                <Input
                  required
                  value={editDomain.name}
                  onChange={(e) =>
                    setEditDomain((p) => ({ ...p, name: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-2">
                <Label>Display Name</Label>
                <Input
                  required
                  value={editDomain.displayName}
                  onChange={(e) =>
                    setEditDomain((p) => ({ ...p, displayName: e.target.value }))
                  }
                />
              </div>

              <div className="space-y-2">
                <Label>Color</Label>
                <select
                  className="w-full px-3 py-2 border rounded-md"
                  value={editDomain.color}
                  onChange={(e) =>
                    setEditDomain((p) => ({ ...p, color: e.target.value }))
                  }
                >
                  {colorOptions.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  type="button"
                  onClick={() => setIsEditDomainOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit">Update Domain</Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation */}
      <ConfirmationDialog
        isOpen={isDeleteDialogOpen}
        onClose={closeDeleteDialog}
        onConfirm={handleDeleteConfirm}
        title={deleteDialogConfig?.title || ''}
        description={deleteDialogConfig?.description || ''}
        isLoading={loading}
      />
    </div>
  );
};

export default Domains;
