import {useState} from "react";

// Shows a recovery key once, with copy and download.
export default function KeyCard({recoveryKey, title = "Save your recovery key",
  children}) {
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(recoveryKey);
    setCopied(true);
  };
  const download = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(
      [`Mumbai 2 Pune Dosa recovery key\n${recoveryKey}\n`],
      {type: "text/plain"}));
    a.download = "m2p-dosa-recovery-key.txt";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href));
  };

  return (
    <section className="key-card" aria-label={title}>
      <h2>{title}</h2>
      {children}
      <div className="key">{recoveryKey}</div>
      <div className="row">
        <button className="btn btn-primary grow" onClick={copy}>
          {copied ? "Copied ✓" : "Copy key"}
        </button>
        <button className="btn btn-outline grow" onClick={download}>
          Download as file
        </button>
      </div>
      <p className="muted small">
        We only show this key once. Never share it: anyone with the key can
        open your account.
      </p>
    </section>
  );
}
