import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { createMemoryRouter, Link, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '../../src/features/admin/ui/ConfirmDialog';
import { DataList, TABLE_QUERY, type Column } from '../../src/features/admin/ui/DataList';
import { ErrorSummary } from '../../src/features/admin/ui/ErrorSummary';
import { FormField } from '../../src/features/admin/ui/FormField';
import { StatusRegion } from '../../src/features/admin/ui/StatusRegion';
import { hasUnsavedChanges, UnsavedChangesGuard } from '../../src/features/admin/ui/UnsavedChanges';

afterEach(() => {
  vi.restoreAllMocks();
});

const pressEscape = (dialog: HTMLElement) =>
  fireEvent(dialog, new Event('cancel', { cancelable: true }));

describe('FormField', () => {
  it('ties the control to its label, error, hint and counter', () => {
    render(
      <FormField
        id="slug"
        label="Slug"
        error="Ese slug ya está en uso"
        hint="Minúsculas y guiones."
        counter={{ length: 5, max: 80 }}
        required
      >
        {(a11y) => <input {...a11y} />}
      </FormField>,
    );

    const input = screen.getByRole('textbox', { name: 'Slug' });
    expect(input).toHaveAccessibleDescription('Ese slug ya está en uso Minúsculas y guiones. 5/80');
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAttribute('aria-required', 'true');
  });

  it('adds nothing that does not apply', () => {
    render(
      <FormField id="slug" label="Slug">
        {(a11y) => <input {...a11y} />}
      </FormField>,
    );

    const input = screen.getByRole('textbox', { name: 'Slug' });
    expect(input).toHaveAttribute('aria-invalid', 'false');
    expect(input).not.toHaveAttribute('aria-describedby');
    expect(input).not.toHaveAttribute('aria-required');
  });
});

describe('ErrorSummary', () => {
  it('waits for the first attempt and skips the fields without an error', () => {
    const errors = [{ id: 'a', message: 'Falta el título' }, { id: 'b' }];
    const { rerender } = render(<ErrorSummary errors={errors} attempt={0} />);
    expect(screen.queryByRole('alert')).toBeNull();

    rerender(<ErrorSummary errors={errors} attempt={1} title="Para publicar falta completar:" />);
    expect(screen.getByRole('alert')).toHaveFocus();
    expect(screen.getByRole('alert')).toHaveTextContent('Para publicar falta completar:');
    expect(screen.getAllByRole('link')).toHaveLength(1);
    expect(screen.getByRole('link')).toHaveAttribute('href', '#a');
  });
});

describe('ConfirmDialog', () => {
  function Example({ busy = false, onConfirm = () => {} }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setOpen(true)}>
          Desactivar RUCVM
        </button>
        <ConfirmDialog
          open={open}
          title="Desactivar RUCVM"
          description="Deja de verse en el sitio, pero no se borra."
          confirmLabel="Desactivar"
          busy={busy}
          onConfirm={onConfirm}
          onCancel={() => setOpen(false)}
        />
      </>
    );
  }
  const open = async () => {
    await userEvent.click(screen.getByRole('button', { name: 'Desactivar RUCVM' }));
    return screen.getByRole('dialog', { name: 'Desactivar RUCVM' });
  };

  it('opens as a modal, described, with the focus on cancel', async () => {
    const showModal = vi.spyOn(HTMLDialogElement.prototype, 'showModal');
    render(<Example />);

    const dialog = await open();

    expect(showModal).toHaveBeenCalledTimes(1);
    expect(dialog).toHaveAccessibleDescription('Deja de verse en el sitio, pero no se borra.');
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  });

  it('gives the focus back to its opener after cancelling or pressing Escape', async () => {
    const onConfirm = vi.fn();
    render(<Example onConfirm={onConfirm} />);

    await userEvent.click(within(await open()).getByRole('button', { name: 'Cancelar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Desactivar RUCVM' })).toHaveFocus();

    pressEscape(await open());
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.getByRole('button', { name: 'Desactivar RUCVM' })).toHaveFocus();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirms with its button', async () => {
    const onConfirm = vi.fn();
    render(<Example onConfirm={onConfirm} />);

    await userEvent.click(within(await open()).getByRole('button', { name: 'Desactivar' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('does not respond while busy, not even to Escape', async () => {
    const onConfirm = vi.fn();
    render(<Example busy onConfirm={onConfirm} />);
    const dialog = await open();

    const buttons = within(dialog).getAllByRole('button');
    for (const button of buttons) {
      expect(button).toHaveAttribute('aria-disabled', 'true');
      await userEvent.click(button);
    }
    pressEscape(dialog);

    expect(dialog).toBeVisible();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('opens again if the browser closes it on its own', async () => {
    render(<Example />);
    const dialog = (await open()) as HTMLDialogElement;

    dialog.close();

    await waitFor(() => expect(dialog.open).toBe(true));
  });
});

describe('ConfirmDialog after a failure', () => {
  function Example({ final }: { final: boolean }) {
    const [failed, setFailed] = useState(false);
    return (
      <ConfirmDialog
        open
        title="Borrar Laravel"
        description="Esta acción no se puede deshacer."
        confirmLabel={failed && final ? undefined : 'Borrar'}
        error={failed ? 'No se pudo borrar.' : undefined}
        onConfirm={() => setFailed(true)}
        onCancel={() => {}}
      />
    );
  }

  it('shows the reason and can try again', async () => {
    render(<Example final={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Borrar' }));

    expect(screen.getByRole('alert')).toHaveTextContent('No se pudo borrar.');
    expect(screen.getByRole('button', { name: 'Borrar' })).toHaveFocus();
  });

  it('keeps the focus inside when there is nothing left to confirm', async () => {
    render(<Example final />);
    await userEvent.click(screen.getByRole('button', { name: 'Borrar' }));

    expect(screen.queryByRole('button', { name: 'Borrar' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  });
});

describe('StatusRegion', () => {
  it('is on the page before there is a message, so the change is announced', () => {
    const { rerender } = render(<StatusRegion message="" />);
    const region = screen.getByRole('status');
    expect(region).toBeEmptyDOMElement();

    rerender(<StatusRegion message="Cambios guardados" />);
    expect(screen.getByRole('status')).toBe(region);
    expect(region).toHaveTextContent('Cambios guardados');
    expect(region).not.toHaveClass('sr-only');
  });
});

describe('DataList', () => {
  interface Project {
    id: number;
    title: string;
    status: string;
  }
  const rows: Project[] = [
    { id: 1, title: 'RUCVM', status: 'Publicado' },
    { id: 2, title: 'Sitio demo', status: 'Borrador' },
  ];
  const columns: [Column<Project>, ...Column<Project>[]] = [
    { key: 'title', header: 'Título', cell: ({ title }) => title },
    { key: 'status', header: 'Estado', cell: ({ status }) => status },
    {
      key: 'actions',
      header: 'Acciones',
      cell: ({ title }) => <button type="button">{`Editar ${title}`}</button>,
    },
  ];
  const list = (items = rows) => (
    <DataList
      caption="Proyectos"
      columns={columns}
      rows={items}
      rowKey={({ id }) => id}
      empty={<p>Todavía no hay proyectos</p>}
    />
  );

  it('is a real table on a wide screen', () => {
    render(list());

    const table = screen.getByRole('table', { name: 'Proyectos' });
    const headers = within(table).getAllByRole('columnheader');
    expect(headers.map((header) => header.textContent)).toEqual(['Título', 'Estado', 'Acciones']);
    expect(within(table).getByRole('rowheader', { name: 'RUCVM' })).toBeVisible();
    expect(within(table).getByRole('button', { name: 'Editar RUCVM' })).toBeVisible();
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('is a list of cards on a narrow one, with the same content in the same order', () => {
    const matchMedia = vi.spyOn(window, 'matchMedia').mockImplementation(
      (media) =>
        ({
          media,
          matches: false,
          addEventListener: () => {},
          removeEventListener: () => {},
        }) as unknown as MediaQueryList,
    );
    render(list());

    expect(matchMedia).toHaveBeenCalledWith(TABLE_QUERY);
    const cards = within(screen.getByRole('list', { name: 'Proyectos' })).getAllByRole('listitem');
    expect(cards.map((card) => card.textContent)).toEqual([
      'RUCVMEstadoPublicadoAccionesEditar RUCVM',
      'Sitio demoEstadoBorradorAccionesEditar Sitio demo',
    ]);
    expect(within(cards[0]!).getByRole('heading', { level: 2, name: 'RUCVM' })).toBeVisible();
    expect(screen.queryByRole('table')).toBeNull();
    // Rendered once, not hidden in the other layout.
    expect(screen.getAllByRole('button', { name: 'Editar RUCVM' })).toHaveLength(1);
  });

  it('shows the empty state without rows', () => {
    render(list([]));

    expect(screen.getByText('Todavía no hay proyectos')).toBeVisible();
    expect(screen.queryByRole('table')).toBeNull();
  });
});

describe('UnsavedChangesGuard', () => {
  function Form() {
    const [dirty, setDirty] = useState(false);
    return (
      <>
        <button type="button" onClick={() => setDirty((current) => !current)}>
          Cambiar
        </button>
        <Link to="/other">Otra pantalla</Link>
        <Link to="?page=2">Misma pantalla</Link>
        <UnsavedChangesGuard when={dirty} />
      </>
    );
  }
  function renderForm() {
    const router = createMemoryRouter(
      [
        { path: '/form', element: <Form /> },
        { path: '/other', element: <p>Otra</p> },
      ],
      { initialEntries: ['/form'] },
    );
    return { router, ...render(<RouterProvider router={router} />) };
  }
  const click = (role: string, name: string) => userEvent.click(screen.getByRole(role, { name }));
  const closingTabIsBlocked = () =>
    !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

  it('asks before leaving with changes: staying keeps the screen, leaving moves on', async () => {
    const { router } = renderForm();
    await click('button', 'Cambiar');

    await click('link', 'Otra pantalla');
    expect(screen.getByRole('dialog', { name: 'Hay cambios sin guardar' })).toBeVisible();
    await click('button', 'Seguir editando');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(router.state.location.pathname).toBe('/form');

    await click('link', 'Otra pantalla');
    await click('button', 'Salir sin guardar');
    expect(await screen.findByText('Otra')).toBeVisible();
    expect(hasUnsavedChanges()).toBe(false);
  });

  it('does not ask for a change within the same screen', async () => {
    const { router } = renderForm();
    await click('button', 'Cambiar');

    await click('link', 'Misma pantalla');

    await waitFor(() => expect(router.state.location.search).toBe('?page=2'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stops the browser from closing the tab only while there are changes', async () => {
    const { unmount } = renderForm();
    expect([hasUnsavedChanges(), closingTabIsBlocked()]).toEqual([false, false]);

    await click('button', 'Cambiar');
    expect([hasUnsavedChanges(), closingTabIsBlocked()]).toEqual([true, true]);

    await click('button', 'Cambiar');
    expect([hasUnsavedChanges(), closingTabIsBlocked()]).toEqual([false, false]);

    await click('button', 'Cambiar');
    unmount();
    expect([hasUnsavedChanges(), closingTabIsBlocked()]).toEqual([false, false]);
  });

  it('lets the person go without asking when nothing changed', async () => {
    renderForm();

    await click('link', 'Otra pantalla');

    expect(await screen.findByText('Otra')).toBeVisible();
  });
});
