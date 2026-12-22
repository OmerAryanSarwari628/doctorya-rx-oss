import { useEffect, useRef, useState } from 'react';
import { liveQuery } from 'dexie';
import { Clock, Search, X } from 'lucide-react';
import { DraftService } from '../../../services/DraftService';
import { formatPatientNumber } from '../../patients/utils/patientIdentity';
import { parsePatientNumberSearch } from '../../patients/utils/patientNumber';
import { normalizeBaseText } from '../../../utils/normalizeText';
import { formatDateTime12Hour } from '../../../utils/localDate';

const searchName = value => normalizeBaseText(value).replace(/[يى]/g, 'ی').replace(/ك/g, 'ک');
const button = 'min-h-11 rounded-xl border border-sky-300 px-3 py-2 font-semibold text-sky-800 hover:bg-sky-50 focus-visible:ring-2 focus-visible:ring-sky-500 dark:text-sky-200 dark:hover:bg-sky-950 disabled:opacity-50';

export default function WaitingDraftActions({ doctorId, disabled, canHold, currentSessionId, switchTo, t, language, dir }) {
    const [rows, setRows] = useState([]);
    const [query, setQuery] = useState('');
    const [selectedKey, setSelectedKey] = useState(null);
    const [busy, setBusy] = useState(false);
    const [failed, setFailed] = useState(false);
    const lock = useRef(false);
    const dialog = useRef(null);
    const backdropPressed = useRef(false);
    useEffect(() => {
        const sub = liveQuery(() => DraftService.listWaiting(doctorId)).subscribe({
            next: setRows, error: () => setFailed(true)
        });
        return () => sub.unsubscribe();
    }, [doctorId]);
    const move = async key => {
        if (lock.current || disabled) return;
        lock.current = true;
        setBusy(true);
        setFailed(false);
        try {
            await switchTo(key);
            dialog.current?.close();
        } catch { setFailed(true); }
        finally { lock.current = false; setBusy(false); }
    };
    const term = searchName(query);
    const number = parsePatientNumberSearch(query);
    const matches = rows.filter(({ data }) =>
        searchName(data.patient?.name || t('prescription.unnamed')).includes(term) ||
        (number !== null && number === data.editor?.patientNumber)
    );
    return <>
        <button type="button" className={button} disabled={disabled || busy || !canHold} onClick={() => move(null)}>{t('prescription.hold')}</button>
        <button type="button" dir={dir} aria-haspopup="dialog" className={button} disabled={disabled || busy || !rows.length} onClick={() => {
            setSelectedKey(null);
            setQuery('');
            dialog.current.showModal();
        }}>
            {t('prescription.waiting')} <bdi dir="ltr">({rows.length.toLocaleString(language)})</bdi>
        </button>
        {failed && !dialog.current?.open && <span role="alert">{t('prescription.waitFailed')}</span>}
        <dialog ref={dialog} dir={dir} aria-labelledby="waiting-drafts-title"
            onCancel={event => { if (lock.current) event.preventDefault(); }}
            onPointerDown={event => { backdropPressed.current = event.target === event.currentTarget; }}
            onClick={event => {
                if (backdropPressed.current && event.target === event.currentTarget && !lock.current) dialog.current.close();
            }}
            className="w-[calc(100%-2rem)] max-w-lg overflow-hidden rounded-2xl bg-white p-0 text-start text-slate-900 shadow-xl backdrop:bg-slate-950/45 dark:bg-gray-800 dark:text-white">
            <div className="flex max-h-[80dvh] flex-col">
                <div className="space-y-3 border-b border-slate-200 p-4 sm:p-5 dark:border-slate-600">
                    <div className="flex items-center gap-3">
                        <Clock size={21} aria-hidden="true" className="shrink-0 text-sky-700 dark:text-sky-300" />
                        <h2 id="waiting-drafts-title" className="flex-1 text-lg font-bold">{t('prescription.waitingTitle')}</h2>
                        <button type="button" disabled={busy} aria-label={t('support.close')} onClick={() => dialog.current.close()}
                            className="grid h-11 w-11 place-items-center rounded-full hover:bg-slate-100 focus-visible:ring-2 dark:hover:bg-gray-700">
                            <X size={19} aria-hidden="true" />
                        </button>
                    </div>
                    <label className="flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 px-3 focus-within:ring-2 focus-within:ring-sky-500 dark:border-slate-600">
                        <Search size={18} aria-hidden="true" className="shrink-0 text-slate-500 dark:text-slate-300" />
                        <input autoFocus type="search" value={query} onChange={event => { setQuery(event.target.value); setSelectedKey(null); }}
                            aria-label={t('appShell.patients.searchLabel')} placeholder={t('appShell.patients.searchPlaceholder')}
                            className="min-w-0 flex-1 bg-transparent py-2 text-start outline-none" />
                    </label>
                </div>
                <ul className="min-h-0 overflow-y-auto overscroll-contain divide-y divide-slate-200 px-4 sm:px-5 dark:divide-slate-600">
                    {matches.map(row => {
                        const current = Boolean(currentSessionId && row.data.editor?.session?.id === currentSessionId);
                        const selected = row.key === selectedKey;
                        return <li key={row.key} className="flex flex-wrap items-center justify-between gap-3 py-3">
                            <div className="min-w-0">
                                <strong className="block break-words"><bdi>{row.data.patient?.name || t('prescription.unnamed')}</bdi></strong>
                                <div className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-slate-600 dark:text-slate-300">
                                    {row.data.editor?.patientNumber > 0 && <span>{t('appShell.patients.patientId')} <bdi dir="ltr">{formatPatientNumber(row.data.editor.patientNumber)}</bdi></span>}
                                    <time dateTime={row.updatedAt}>{formatDateTime12Hour(row.updatedAt, language)}</time>
                                </div>
                            </div>
                            {current ? <span className="text-sm font-semibold">{t('prescription.currentDraft')}</span> :
                                <button type="button" className={button} disabled={busy || disabled} onClick={() => canHold && !selected ? setSelectedKey(row.key) : move(row.key)}>
                                    {t(selected ? 'prescription.holdAndResume' : 'prescription.resumeWaiting')}
                                </button>}
                        </li>;
                    })}
                </ul>
                {!matches.length && <p role="status" className="p-5 text-center text-slate-600 dark:text-slate-300">{t('appShell.patients.noResults')}</p>}
                {failed && <p role="alert" className="px-5 pb-4">{t('prescription.waitFailed')}</p>}
            </div>
        </dialog>
    </>;
}
