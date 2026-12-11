import { Crown, Sparkles, X } from 'lucide-react';
import { SANCTUM_COSMETICS } from '../data/rituals';

export default function SanctumVaultModal({ isOpen, onClose }) {
  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="vault-modal"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Sanctum Vault Monetization Preview"
      >
        <div className="modal-header">
          <div className="modal-title-group">
            <Crown size={20} className="gold-icon" />
            <div>
              <h3>Sanctum Vault</h3>
              <p>Future supporter cosmetics &amp; finisher packs</p>
            </div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close vault">
            <X size={18} />
          </button>
        </div>

        <div className="vault-grid">
          {SANCTUM_COSMETICS.map((item) => (
            <div key={item.id} className="vault-card" style={{ '--swatch': item.swatch }}>
              <div className="vault-card-top">
                <span className="vault-tier">{item.tier}</span>
                <span className="vault-price">{item.price}</span>
              </div>
              <h4>{item.name}</h4>
              <p>{item.description}</p>
              <button type="button" className="vault-preview-btn" disabled>
                <Sparkles size={14} />
                <span>Coming Soon</span>
              </button>
            </div>
          ))}
        </div>

        <p className="vault-footnote">
          Concept preview for future Stripe / Ko-fi / cosmetic unlocks. Core soul reaping stays 100% free.
        </p>
      </div>
    </div>
  );
}
