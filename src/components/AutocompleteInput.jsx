import React, { useState, useEffect, useRef } from 'react';
import { Plus } from 'lucide-react';
import { usageStore } from '../utils/usageStore';
import FullTextOptionLabel from './FullTextOptionLabel';

const AutocompleteInput = ({
    value,
    onChange,
    onSelect,
    onAddNew,
    searchService,
    placeholder,
    className,
    inputRef,
    onKeyDown,
    onBlur,
    accountId,
    category
}) => {
    const [suggestions, setSuggestions] = useState([]);
    const [showSuggestions, setShowSuggestions] = useState(false);
    const [highlightedIndex, setHighlightedIndex] = useState(-1);
    const [tooltipIndex, setTooltipIndex] = useState(-1);
    const [isLoading, setIsLoading] = useState(false);
    const [hasResolvedQuery, setHasResolvedQuery] = useState(false);
    const wrapperRef = useRef(null);
    const listRef = useRef(null);
    const resultCacheRef = useRef(new Map());
    const normalizeForMatch = (text) => String(text || '').trim().replace(/\s+/g, ' ').toLowerCase();
    const isMedicineNameCategory = category === 'medicineName';
    const rankByCounts = (items, counts, getValueFn = (x) => x) => {
        if (!counts || !items || items.length === 0) return items || [];
        return [...items].sort((a, b) => {
            const valA = getValueFn(a);
            const valB = getValueFn(b);
            const scoreA = counts[valA] || 0;
            const scoreB = counts[valB] || 0;
            if (scoreA !== scoreB) return scoreB - scoreA;
            const strA = String(valA || '').toLowerCase();
            const strB = String(valB || '').toLowerCase();
            if (strA < strB) return -1;
            if (strA > strB) return 1;
            return 0;
        });
    };

    // Ref tracking for debounce and latest request
    const requestIdRef = useRef(0);
    const debounceTimer = useRef(null);

    // Cleanup debounce timer on unmount
    useEffect(() => {
        return () => {
            if (debounceTimer.current) {
                clearTimeout(debounceTimer.current);
            }
        };
    }, []);

    useEffect(() => {
        const handleClickOutside = (event) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
                setShowSuggestions(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [wrapperRef]);

    useEffect(() => {
        if (!value || value.trim().length === 0) {
            setShowSuggestions(false);
            setSuggestions([]);
            setHighlightedIndex(-1);
            setTooltipIndex(-1);
            setIsLoading(false);
            setHasResolvedQuery(false);
        }
    }, [value]);

    useEffect(() => {
        if (showSuggestions && listRef.current && highlightedIndex >= 0) {
            const element = listRef.current.children[highlightedIndex];
            if (element) {
                element.scrollIntoView({ block: 'nearest' });
            }
        }
    }, [highlightedIndex, showSuggestions]);

    const handleInputChange = (e) => {
        const query = e.target.value;
        const trimmedQuery = query.trim();
        const normalizedQuery = normalizeForMatch(trimmedQuery);
        onChange(query);
        setHighlightedIndex(-1);
        setTooltipIndex(-1);

        // Increment request ID to track the latest input event
        const currentId = ++requestIdRef.current;

        // Clear previous timer
        if (debounceTimer.current) {
            clearTimeout(debounceTimer.current);
        }

        if (trimmedQuery.length <= 1) {
            setSuggestions([]);
            setShowSuggestions(false);
            setIsLoading(false);
            setHasResolvedQuery(false);
            return;
        }

        if (isMedicineNameCategory) {
            const cached = resultCacheRef.current.get(normalizedQuery);
            if (cached && Date.now() - cached.time < 30000) {
                setSuggestions(cached.items);
                setShowSuggestions(true);
                setIsLoading(false);
                setHasResolvedQuery(true);
                return;
            }
        }

        setShowSuggestions(true);
        setIsLoading(true);
        setHasResolvedQuery(false);

        // Set new debounced search
        debounceTimer.current = setTimeout(async () => {
            try {
                const results = await searchService(query);
                if (currentId === requestIdRef.current) {
                    const usePrefixFirst = category === 'medicineName' || category === 'finding' || category === 'diagnosis';
                    const counts = accountId && category ? usageStore.getCounts(accountId, category) : null;
                    let nextSuggestions = [];
                    if (usePrefixFirst && normalizedQuery) {
                        const startsWithMatches = results.filter((item) => {
                            const name = normalizeForMatch(item?.name);
                            return name.startsWith(normalizedQuery);
                        });
                        const containsMatches = results.filter((item) => {
                            const name = normalizeForMatch(item?.name);
                            return !name.startsWith(normalizedQuery) && name.includes(normalizedQuery);
                        });
                        const startsWithIds = new Set(startsWithMatches.map((item) => item.id));
                        const containsIds = new Set(containsMatches.map((item) => item.id));
                        const remainingMatches = results.filter((item) => !startsWithIds.has(item.id) && !containsIds.has(item.id));

                        const rankedStartsWith = rankByCounts(startsWithMatches, counts, (item) => item.name);
                        const rankedContains = rankByCounts(containsMatches, counts, (item) => item.name);
                        const rankedRemaining = rankByCounts(remainingMatches, counts, (item) => item.name);
                        nextSuggestions = [...rankedStartsWith, ...rankedContains, ...rankedRemaining];
                    } else {
                        nextSuggestions = rankByCounts(results, counts, (item) => item.name);
                    }
                    if (isMedicineNameCategory) {
                        if (resultCacheRef.current.size > 80) {
                            const firstKey = resultCacheRef.current.keys().next().value;
                            if (firstKey) resultCacheRef.current.delete(firstKey);
                        }
                        resultCacheRef.current.set(normalizedQuery, { items: nextSuggestions, time: Date.now() });
                    }
                    setSuggestions(nextSuggestions);
                    setShowSuggestions(true);
                    setIsLoading(false);
                    setHasResolvedQuery(true);
                }
            } catch (error) {
                if (currentId === requestIdRef.current) {
                    setSuggestions([]);
                    setShowSuggestions(false);
                    setIsLoading(false);
                    setHasResolvedQuery(false);
                }
                console.error("Autocomplete search error:", error);
            }
        }, 90);
    };

    const handleSelect = (item) => {
        onSelect(item);
        // Track usage
        if (accountId && category && item?.name) {
            usageStore.bump(accountId, category, item.name);
        }
        setShowSuggestions(false);
        setHighlightedIndex(-1);
        setTooltipIndex(-1);
    };

    const handleKeyDown = (e) => {
        const isOpen = showSuggestions && suggestions.length > 0;

        if (isOpen) {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setHighlightedIndex(prev => { const next = prev < suggestions.length - 1 ? prev + 1 : prev; setTooltipIndex(next); return next; });
                return;
            }
            if (e.key === 'ArrowUp') {
                e.preventDefault();
                setHighlightedIndex(prev => { const next = prev > 0 ? prev - 1 : 0; setTooltipIndex(next); return next; });
                return;
            }
            if (e.key === 'Enter') {
                if (highlightedIndex >= 0) {
                    e.preventDefault();
                    handleSelect(suggestions[highlightedIndex]);
                    return;
                }
            }
            if (e.key === 'Escape') {
                e.preventDefault();
                setShowSuggestions(false);
                setHighlightedIndex(-1);
                setTooltipIndex(-1);
                return;
            }
            if (e.key === 'Tab') {
                if (highlightedIndex >= 0) {
                    e.preventDefault();
                    handleSelect(suggestions[highlightedIndex]);
                    // Allow default tab behavior to move focus
                    return;
                }
            }
        } else {
            if (e.key === 'ArrowDown' && value.trim().length > 1) {
                // If we have suggestions in state or could fetch them?
                // The current logic only fetches on change. 
                // If suggestions are already there (e.g. closed via Esc), reopen.
                if (suggestions.length > 0) {
                    e.preventDefault();
                    setShowSuggestions(true);
                    setHighlightedIndex(0);
                    setTooltipIndex(0);
                    return;
                }
            }
        }

        if (onKeyDown) {
            onKeyDown(e, () => setShowSuggestions(false));
        }
    };

    return (
        <div ref={wrapperRef} className="relative w-full min-w-0" role="listbox">
            <input
                ref={inputRef}
                type="text"
                value={value}
                onChange={handleInputChange}
                onKeyDown={handleKeyDown}
                placeholder={placeholder}
                className={`w-full min-w-0 md:min-h-[44px] lg:min-h-0 ${className ?? ""}`}
                onFocus={() => value.trim().length > 1 && setShowSuggestions(true)}
                onBlur={onBlur}
                aria-expanded={showSuggestions}
                aria-activedescendant={highlightedIndex >= 0 ? `suggestion-${highlightedIndex}` : undefined}
                aria-controls="medicine-suggestions-list"
                aria-autocomplete="list"
            />

            {showSuggestions && value.trim().length > 0 && (
                <div 
                    id="medicine-suggestions-list"
                    ref={listRef}
                    className="absolute left-0 z-[9999] w-full bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg mt-1 max-h-60 overflow-y-auto text-start"
                >
                    {suggestions.length > 0 ? (
                        suggestions.map((item, index) => (
                            <div
                                key={index}
                                id={`suggestion-${index}`}
                                role="option"
                                aria-selected={index === highlightedIndex}
                                aria-label={item.name}
                                className={`px-4 py-2 cursor-pointer text-sm text-gray-700 dark:text-gray-200 flex min-w-0 items-center ${
                                    index === highlightedIndex 
                                        ? 'bg-blue-100 dark:bg-gray-600' 
                                        : 'hover:bg-blue-50 dark:hover:bg-gray-700'
                                }`}
                                onMouseDown={(e) => {
                                    e.preventDefault();
                                    handleSelect(item);
                                }}
                                onMouseEnter={() => setTooltipIndex(index)}
                                onMouseLeave={() => setTooltipIndex((current) => current === index ? -1 : current)}
                            >
                                <FullTextOptionLabel text={item.name} visible={tooltipIndex === index} />
                            </div>
                        ))
                    ) : isLoading ? (
                        <div className="px-4 py-2 md:py-3 lg:py-2 text-sm text-gray-500 dark:text-gray-400">
                            Searching...
                        </div>
                    ) : hasResolvedQuery && value.trim().length > 1 ? (
                        <div
                            className="px-4 py-2 md:py-3 lg:py-2 hover:bg-blue-50 dark:hover:bg-gray-700 cursor-pointer text-sm text-blue-600 dark:text-blue-400 flex items-center gap-2"
                            onMouseDown={(e) => {
                                e.preventDefault();
                                onAddNew(value);
                                setShowSuggestions(false);
                                if (isMedicineNameCategory) {
                                    resultCacheRef.current.clear();
                                }
                            }}
                        >
                            <Plus size={14} /> Add "{value}" to database
                        </div>
                    ) : null}
                </div>
            )}
        </div>
    );
};

export default AutocompleteInput;
