export const CSS_PX_PER_MM = 96 / 25.4;
export const A4_PRINT_FRAGMENT_HEIGHT_PX = 297 * CSS_PX_PER_MM;
export const PRINT_FRAGMENT_TOLERANCE_PX = 0.5;

const getNormalFlowBottom = (page, pageTop) => Math.max(
    0,
    ...Array.from(page.querySelectorAll('*'))
        .filter((element) => {
            const style = getComputedStyle(element);
            return style.display !== 'none' && style.position !== 'absolute' && style.position !== 'fixed';
        })
        .map((element) => element.getBoundingClientRect().bottom - pageTop)
);

export const measureA4PrintFragmentFit = (
    root,
    { allowedHeightPx = A4_PRINT_FRAGMENT_HEIGHT_PX, tolerancePx = PRINT_FRAGMENT_TOLERANCE_PX } = {}
) => Array.from(root.querySelectorAll('.print-page')).map((page, index) => {
    const pageRect = page.getBoundingClientRect();
    const footer = page.querySelector('.print-footer-block');
    const footerRect = footer?.getBoundingClientRect() || null;
    const medicineLists = Array.from(page.querySelectorAll('.print-medicine-list'));
    const medicineRows = Array.from(page.querySelectorAll('.print-medicine-row'));
    const footerTop = footerRect ? footerRect.top - pageRect.top : allowedHeightPx;
    const lastMedicineBottom = medicineRows.length > 0
        ? Math.max(...medicineRows.map((row) => row.getBoundingClientRect().bottom - pageRect.top))
        : 0;
    const footerBottom = footerRect ? footerRect.bottom - pageRect.top : null;
    const normalFlowBottom = getNormalFlowBottom(page, pageRect.top);
    const medicineContainersFit = medicineLists.every(
        (list) => list.scrollHeight <= list.clientHeight + 1
    );
    const fits = pageRect.height <= allowedHeightPx + tolerancePx
        && page.scrollHeight <= Math.ceil(allowedHeightPx)
        && (footerBottom === null || footerBottom <= allowedHeightPx + tolerancePx)
        && normalFlowBottom <= allowedHeightPx + tolerancePx
        && medicineContainersFit
        && lastMedicineBottom <= footerTop + tolerancePx;

    return {
        page: index + 1,
        allowedHeightPx,
        outerHeightPx: pageRect.height,
        scrollHeightPx: page.scrollHeight,
        footerBottomPx: footerBottom,
        normalFlowBottomPx: normalFlowBottom,
        medicineContainersFit,
        lastMedicineBottomPx: lastMedicineBottom,
        footerTopPx: footerTop,
        fits
    };
});

export const assertA4PrintFragmentsFit = (root, options) => {
    const results = measureA4PrintFragmentFit(root, options);
    const failures = results.filter((result) => !result.fits);
    if (failures.length > 0) {
        throw new Error(`A4 physical-fragment fit failed on page(s): ${failures.map(({ page }) => page).join(', ')}`);
    }
    return results;
};
