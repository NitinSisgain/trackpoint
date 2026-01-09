import { useState, useEffect } from 'react';
import { Plus, Globe, Edit } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import api from '@/lib/api';
import { Domain } from '@/types';

interface DomainSelectionDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onDomainSelect: (domain: Domain) => void;
}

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

const DomainSelectionDialog = ({ isOpen, onClose, onDomainSelect }: DomainSelectionDialogProps) => {
  const [domains, setDomains] = useState<Domain[]>([]);
  const [loading, setLoading] = useState(false);
  const [showAddDomain, setShowAddDomain] = useState(false);
  const [showEditDomain, setShowEditDomain] = useState(false);
  const [selectedDomainForEdit, setSelectedDomainForEdit] = useState<Domain | null>(null);
  const [newDomain, setNewDomain] = useState({
    name: '',
    displayName: '',
    color: 'indigo',
  });
  const [editDomain, setEditDomain] = useState({
    name: '',
    displayName: '',
  });

  const loadDomains = async () => {
    try {
      setLoading(true);
      const response = await api.getDomains();
      if (response.success && Array.isArray(response.data)) {
        setDomains(response.data);
      }
    } catch (error: any) {
      console.error('Failed to load domains', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      loadDomains();
    }
  }, [isOpen]);

  const handleDomainSelect = (domain: Domain) => {
    onDomainSelect(domain);
    onClose();
  };

  const handleAddDomain = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    try {
      setLoading(true);
      const response = await api.createDomain(newDomain);
      if (response.success) {
        toast.success('Domain added successfully');
        setNewDomain({
          name: '',
          displayName: '',
          color: 'indigo',
        });
        setShowAddDomain(false);
        await loadDomains();
        // Auto-select the newly created domain
        if (response.data) {
          onDomainSelect(response.data);
          onClose();
        }
      } else {
        toast.error(response.message || 'Failed to add domain');
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to add domain');
    } finally {
      setLoading(false);
    }
  };

  const handleEditDomain = (domain: Domain, e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click
    setSelectedDomainForEdit(domain);
    setEditDomain({
      name: domain.name,
      displayName: domain.displayName,
    });
    setShowEditDomain(true);
  };

  const handleUpdateDomain = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedDomainForEdit) return;

    try {
      setLoading(true);
      const response = await api.updateDomain(selectedDomainForEdit.id, {
        name: editDomain.name,
        displayName: editDomain.displayName,
        color: selectedDomainForEdit.color, // Keep existing color
      });
      if (response.success) {
        toast.success('Domain updated successfully');
        setShowEditDomain(false);
        setSelectedDomainForEdit(null);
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

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-4xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Select Domain</DialogTitle>
        </DialogHeader>

        {showEditDomain ? (
          <div>
            <form onSubmit={handleUpdateDomain} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="edit_domain_name">Domain Name</Label>
                  <Input
                    id="edit_domain_name"
                    placeholder="example.com"
                    required
                    value={editDomain.name}
                    onChange={(e) => setEditDomain(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="edit_display_name">Display Name</Label>
                  <Input
                    id="edit_display_name"
                    placeholder="Example Domain"
                    required
                    value={editDomain.displayName}
                    onChange={(e) => setEditDomain(prev => ({ ...prev, displayName: e.target.value }))}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => {
                  setShowEditDomain(false);
                  setSelectedDomainForEdit(null);
                }}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Updating...' : 'Update Domain'}
                </Button>
              </div>
            </form>
          </div>
        ) : showAddDomain ? (
          <div>
            <form onSubmit={handleAddDomain} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="domain_name">Domain Name</Label>
                  <Input
                    id="domain_name"
                    placeholder="example.com"
                    required
                    value={newDomain.name}
                    onChange={(e) => setNewDomain(prev => ({ ...prev, name: e.target.value }))}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="display_name">Display Name</Label>
                  <Input
                    id="display_name"
                    placeholder="Example Domain"
                    required
                    value={newDomain.displayName}
                    onChange={(e) => setNewDomain(prev => ({ ...prev, displayName: e.target.value }))}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => setShowAddDomain(false)}>
                  Cancel
                </Button>
                <Button type="submit" disabled={loading}>
                  {loading ? 'Adding...' : 'Add Domain & Continue'}
                </Button>
              </div>
            </form>
          </div>
        ) : (
          <div className="space-y-6">
            <p className="text-sm text-muted-foreground">
              Select a domain to continue with adding a lead
            </p>

            {loading ? (
              <div className="text-center py-8 text-muted-foreground">Loading domains...</div>
            ) : domains.length === 0 ? (
              <div className="text-center py-8">
                <Globe className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground mb-4">No domains available</p>
                <Button onClick={() => setShowAddDomain(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Add Your First Domain
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {domains.map((domain) => (
                  <Card
                    key={domain.id}
                    className="cursor-pointer hover:shadow-md transition-shadow border border-muted/60 relative"
                    onClick={() => handleDomainSelect(domain)}
                  >
                    <CardContent className="p-4 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-1 min-w-0">
                          <Globe className="h-4 w-4 text-muted-foreground flex-shrink-0" />
                          <h3 className="font-semibold text-base truncate">{domain.displayName}</h3>
                          {domain.isDefault && (
                            <span className="text-xs px-2 py-0.5 rounded-full bg-muted text-muted-foreground flex-shrink-0">Default</span>
                          )}
                        </div>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 flex-shrink-0"
                          onClick={(e) => handleEditDomain(domain, e)}
                          title="Edit domain"
                        >
                          <Edit className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                      <p className="text-sm text-muted-foreground truncate">{domain.name}</p>
                    </CardContent>
                  </Card>
                ))}
                <Card
                  className="cursor-pointer hover:shadow-md transition-shadow border-dashed border-muted/60 flex items-center justify-center"
                  onClick={() => setShowAddDomain(true)}
                >
                  <CardContent className="p-4 text-center flex flex-col items-center gap-2">
                    <div className="w-10 h-10 rounded-full border border-dashed border-muted-foreground/50 flex items-center justify-center">
                      <Plus className="h-5 w-5 text-muted-foreground" />
                    </div>
                    <p className="text-sm font-medium">Add Domain</p>
                  </CardContent>
                </Card>
              </div>
            )}

            <div className="flex justify-end">
              <Button variant="outline" onClick={onClose}>
                Cancel
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
};

export default DomainSelectionDialog;



