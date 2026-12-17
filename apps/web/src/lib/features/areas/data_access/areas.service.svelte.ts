import { createContext } from 'svelte';
import { toast } from 'svelte-sonner';
import { areasApiService } from './areas-api.service';
import { areasTransformService } from './areas-transform.service';
import { areaFormSchema, type AreaItem, type WorkflowType } from './areas.model';

export class AreasService {
  items = $state<AreaItem[]>([]);
  loading = $state(true);
  isSubmitting = $state(false);
  sheetOpen = $state(false);
  editingId = $state<string | null>(null);
  formName = $state('');
  formDescription = $state('');
  formColor = $state('blue');
  formWorkflow = $state<WorkflowType>('now_later');
  formWipLimit = $state('');
  formShowBadgeCount = $state(true);
  error = $state('');

  activeItems = $derived(this.items.filter((item) => !item.isArchived));

  /**
  - @author arefin
  - @description Loads all Areas of Life from the backend API
  */
  async load(): Promise<void> {
    this.loading = true;
    this.error = '';
    try {
      const rows = await areasApiService.list();
      this.items = rows.map((row) => areasTransformService.fromApi(row));
    } catch (cause) {
      this.error = cause instanceof Error ? cause.message : 'Unable to load areas';
    } finally {
      this.loading = false;
    }
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet to create a new Area of Life
  */
  openCreate(): void {
    this.editingId = null;
    this.formName = '';
    this.formDescription = '';
    this.formColor = 'blue';
    this.formWorkflow = 'now_later';
    this.formWipLimit = '';
    this.formShowBadgeCount = true;
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Opens the right-side sheet populated with an existing Area of Life
  */
  openEdit(area: AreaItem): void {
    this.editingId = area.id;
    this.formName = area.name;
    this.formDescription = area.description;
    this.formColor = area.color;
    this.formWorkflow = area.workflow;
    this.formWipLimit = area.wipLimit !== null ? String(area.wipLimit) : '';
    this.formShowBadgeCount = area.showBadgeCount;
    this.sheetOpen = true;
  }

  /**
  - @author arefin
  - @description Validates and saves the Area form to the API
  */
  async submitForm(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const parsed = areaFormSchema.safeParse({
      name: this.formName,
      description: this.formDescription,
      color: this.formColor,
      workflow: this.formWorkflow,
      wipLimit: this.formWipLimit.trim() ? Number(this.formWipLimit) : null,
      showBadgeCount: this.formShowBadgeCount
    });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? 'Invalid area fields');
      return;
    }

    this.isSubmitting = true;
    try {
      if (this.editingId) {
        const updated = await areasApiService.update(
          this.editingId,
          areasTransformService.toUpdatePayload(parsed.data)
        );
        const mapped = areasTransformService.fromApi(updated);
        this.items = this.items.map((item) => (item.id === mapped.id ? mapped : item));
        toast.success('Area updated');
      } else {
        const created = await areasApiService.create(
          areasTransformService.toCreatePayload(parsed.data, this.items.length)
        );
        this.items = [...this.items, areasTransformService.fromApi(created)];
        toast.success('Area created');
      }
      this.sheetOpen = false;
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to save area');
    } finally {
      this.isSubmitting = false;
    }
  }

  /**
  - @author arefin
  - @description Deletes an Area of Life from the workspace
  */
  async removeArea(id: string): Promise<void> {
    try {
      await areasApiService.remove(id);
      this.items = this.items.filter((item) => item.id !== id);
      toast.success('Area deleted');
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : 'Unable to delete area');
    }
  }
}

export const [getAreasService, setAreasService] = createContext<AreasService>();
