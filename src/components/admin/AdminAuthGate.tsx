import React, { useState, useEffect } from 'react';
import { ShieldAlert, Link2, ArrowRight, CheckCircle2, AlertCircle, Lock } from 'lucide-react';

export interface AdminAuthGateProps {
  onSuccess: () => void;
  onRequestLink: (email?: string) => Promise<{ ok: boolean; accessLink?: string; token?: string; error?: string }>;
  onVerify: (token?: string, masterKey?: string) => Promise<{ ok: boolean; error?: string }>;
}

const attemptedUrlTokens = new Set<string>();

export const AdminAuthGate: React.FC<AdminAuthGateProps> = ({
  onSuccess,
  onRequestLink,
  onVerify,
}) => {
  const [verifyingToken, setVerifyingToken] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return Boolean(params.get('token'));
  });
  const [generatingLink, setGeneratingLink] = useState(false);
  const [oneTimeLink, setOneTimeLink] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Automatically verify one-time administrator access token from URL query (deduplicated for StrictMode)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const urlToken = params.get('token');
    if (urlToken && !attemptedUrlTokens.has(urlToken)) {
      attemptedUrlTokens.add(urlToken);
      setVerifyingToken(true);
      setErrorMsg(null);
      onVerify(urlToken).then((res) => {
        setVerifyingToken(false);
        if (res.ok) {
          window.history.replaceState({}, document.title, '/cmssuperadmin2026');
          onSuccess();
        } else {
          setErrorMsg(res.error || 'This one-time access link has expired or has already been used.');
        }
      });
    }
  }, [onVerify, onSuccess]);

  const handleIssueOwnerLink = async () => {
    setGeneratingLink(true);
    setErrorMsg(null);
    const res = await onRequestLink('admin@midecoys.studio');
    setGeneratingLink(false);
    if (res.ok && res.accessLink) {
      setOneTimeLink(res.accessLink);
    } else {
      setErrorMsg(res.error || 'Unable to issue temporary administrator access link.');
    }
  };

  const handleFollowOneTimeLink = async (link: string) => {
    if (verifyingToken) return;
    const tokenPart = link.split('token=')[1];
    if (!tokenPart) return;
    setVerifyingToken(true);
    const res = await onVerify(decodeURIComponent(tokenPart));
    setVerifyingToken(false);
    if (res.ok) {
      window.history.replaceState({}, document.title, '/cmssuperadmin2026');
      onSuccess();
    } else {
      setErrorMsg(res.error || 'Failed to validate one-time administrator token.');
    }
  };

  if (verifyingToken) {
    return (
      <div className="min-h-screen bg-[#090A08] text-[#F6F7F3] flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#151813] border border-white/10 rounded-3xl p-8 text-center space-y-4 shadow-2xl">
          <div className="w-12 h-12 rounded-2xl bg-[#C5FF3D]/15 border border-[#C5FF3D]/40 flex items-center justify-center mx-auto text-[#C5FF3D] animate-pulse">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="text-lg font-semibold font-display">Verifying One-Time Access Link...</h1>
          <p className="text-xs text-[#A0A49B]">
            Validating cryptographic signature on the server and establishing a secure HttpOnly session.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#090A08] text-[#F6F7F3] flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg bg-[#151813] border border-white/10 rounded-3xl p-5 sm:p-10 shadow-2xl space-y-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-[#A0A49B] shrink-0">
            <ShieldAlert className="w-5 h-5" />
          </div>
          <div>
            <span className="text-[11px] font-mono uppercase tracking-widest text-[#A0A49B]">
              HTTP 403 · RESOURCE UNAVAILABLE
            </span>
            <h1 className="text-xl font-semibold text-white font-display">
              Page unavailable to public visitors
            </h1>
          </div>
        </div>

        <p className="text-xs sm:text-sm text-[#A0A49B] leading-relaxed">
          This route does not provide a public login or registration form. Access is restricted exclusively to the studio owner via a{' '}
          <strong className="text-white font-semibold">short-lived, single-use administrator link</strong> verified server-side with an{' '}
          <code className="text-[#C5FF3D] font-mono">HttpOnly</code> session cookie.
        </p>

        {errorMsg && (
          <div className="p-3.5 rounded-2xl bg-rose-950/40 border border-rose-800/50 text-rose-200 text-xs flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Owner One-Time Access Link Generator for Server-Verified Session */}
        <div className="pt-4 border-t border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-[#A0A49B]">
              Owner Verification (One-Time Link)
            </span>
            <span className="text-[11px] font-mono text-[#C5FF3D] bg-[#C5FF3D]/10 px-2.5 py-0.5 rounded-full whitespace-nowrap shrink-0">
              TTL: 15 min
            </span>
          </div>

          {!oneTimeLink ? (
            <button
              type="button"
              onClick={handleIssueOwnerLink}
              disabled={generatingLink}
              className="w-full min-h-[44px] flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#20231E] hover:bg-[#2a2e27] text-white border border-white/15 text-xs font-bold transition-all cursor-pointer"
            >
              <Link2 className="w-4 h-4 text-[#C5FF3D]" />
              <span>
                {generatingLink
                  ? 'Requesting one-time token from server...'
                  : 'Issue One-Time Administrator Access Link'}
              </span>
            </button>
          ) : (
            <div className="p-4 rounded-2xl bg-[#090A08] border border-[#C5FF3D]/40 space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold text-[#C5FF3D]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Server-Signed One-Time Link Generated</span>
              </div>
              <p className="text-[11px] text-[#A0A49B] font-mono break-all bg-[#151813] p-2.5 rounded-xl border border-white/5">
                {oneTimeLink}
              </p>
              <button
                type="button"
                onClick={() => handleFollowOneTimeLink(oneTimeLink)}
                className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-[#C5FF3D] text-[#090A08] font-bold text-xs hover:bg-[#b5f02b] transition-colors cursor-pointer"
              >
                <span>Enter Dashboard with One-Time Link</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#A0A49B]">
          <a href="/" className="min-h-[44px] inline-flex items-center hover:text-white transition-colors">
            ← Return to public portfolio
          </a>
          <span className="font-mono text-[11px] opacity-70">Zero-Leak Auth Gate</span>
        </div>
      </div>
    </div>
  );
};
