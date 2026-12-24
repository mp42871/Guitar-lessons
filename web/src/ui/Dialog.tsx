import { type ReactNode, useEffect, useId, useRef } from 'react';

interface Props {
  title: string;
  onClose(): void;
  children: ReactNode;
}

/** A window over the page. Escape closes it, and focus goes back to where it was. */
export function Dialog({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <h2 id={id}>{title}</h2>
      {children}
    </dialog>
  );
}

interface ConfirmProps {
  title: string;
  text: string;
  action: string;
  error?: string;
  busy?: boolean;
  onConfirm(): void;
  onClose(): void;
}

export const Confirm = ({ title, text, action, error, busy, onConfirm, onClose }: ConfirmProps) => (
  <Dialog title={title} onClose={onClose}>
    <p>{text}</p>
    <Problem text={error} />
    <div className="actions">
      <button type="button" className="go" disabled={busy} onClick={onConfirm}>
        {action}
      </button>
      <button type="button" className="quiet" autoFocus onClick={onClose}>
        Cancel
      </button>
    </div>
  </Dialog>
);

export const Problem = ({ text }: { text?: string | undefined }) =>
  text ? (
    <p className="problem" role="alert">
      {text}
    </p>
  ) : null;
