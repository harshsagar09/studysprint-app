import { useEffect, useRef, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import type { StudentProfile } from '../types/study';

interface ProfileDialogProps {
  open: boolean;
  profile: StudentProfile;
  onClose: () => void;
  onSave: (profile: StudentProfile) => void;
}

export function ProfileDialog({ open, profile, onClose, onSave }: ProfileDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [name, setName] = useState(profile.name);
  const [studentClass, setStudentClass] = useState(profile.studentClass);

  useEffect(() => {
    setName(profile.name);
    setStudentClass(profile.studentClass);
  }, [profile, open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    onSave({
      name: name.trim() || 'Student Demo',
      studentClass: studentClass.trim() || 'Class 10',
    });
    onClose();
  }

  const initial = ((name || profile.name).match(/[A-Za-z0-9]/)?.[0] ?? 'S').toUpperCase();

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="w-[min(92vw,420px)] m-auto border border-[#454a73] rounded-[20px] bg-[#191d34] text-[#f5f6ff] p-6 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-3 mb-5">
        <div className="flex items-center gap-3">
          <span className="profile-avatar" aria-hidden="true">{initial}</span>
          <div>
            <h2 className="text-[1.1rem] font-bold">Student Profile</h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close profile dialog"
          className="w-9 h-9 rounded-full grid place-items-center bg-[#252a43] text-[#c8cce0] hover:text-white border-0 cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="grid gap-3.5">
        <div>
          <label htmlFor="profile-name" className="block text-[0.84rem] font-semibold text-[#e4e6f5] mb-1.5">
            Name
          </label>
          <input
            id="profile-name"
            type="text"
            maxLength={32}
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#252a43] border border-[#4c5377] text-white text-[0.95rem]"
          />
        </div>

        <div>
          <label htmlFor="profile-class" className="block text-[0.84rem] font-semibold text-[#e4e6f5] mb-1.5">
            Class / Grade
          </label>
          <input
            id="profile-class"
            type="text"
            maxLength={24}
            value={studentClass}
            onChange={(e) => setStudentClass(e.target.value)}
            className="w-full min-h-[42px] px-3 rounded-[10px] bg-[#252a43] border border-[#4c5377] text-white text-[0.95rem]"
          />
        </div>

        <div className="flex justify-end gap-2 mt-2">
          <button type="button" onClick={onClose} className="ss-btn ss-btn-ghost ss-btn-sm">
            Cancel
          </button>
          <button type="submit" className="ss-btn ss-btn-gradient ss-btn-sm">
            Save
          </button>
        </div>
      </form>
    </dialog>
  );
}
