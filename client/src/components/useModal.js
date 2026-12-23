import {useEffect, useRef} from "react";

// Props for a <dialog> that opens as a modal when it mounts and closes on a
// backdrop click. No close() on cleanup: it fires onClose, and React's dev
// mode runs the effect twice, which shut the dialog at once. Unmounting
// removes it anyway.
export default function useModal(onClose) {
  const ref = useRef(null);
  useEffect(() => {
    if (!ref.current.open) ref.current.showModal();
  }, []);
  return {ref, onClose, onClick: (e) => e.target === ref.current && onClose()};
}
