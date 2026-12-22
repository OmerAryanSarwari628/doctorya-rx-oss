import React from 'react';

const MedicineListSection = ({ t, instructionOptions, medicines, openEdit, openMedicineDeleteConfirm }) => (
    <>
                    {/* Right Panel (Prescription List Only) */}
                    <div className="w-full lg:w-[76%] flex flex-col min-w-0">
                        {/* Medicine List */}
                        < div className="flex-1 min-w-0 w-full bg-white/50 dark:bg-white/5 backdrop-blur-sm rounded-xl border border-gray-100 dark:border-white/10 p-4" >
                            {(() => {
                                const getInstructionLabel = (val) => {
                                    const option = instructionOptions.find(o => o.value === val);
                                    return option ? option.label : val;
                                };

                                return (
                                    <div className="flex flex-col gap-4">
                                        {medicines.map((med, index) => (
                                            <div
                                                key={med.id}
                                                dir="ltr"
                                                role="button"
                                                tabIndex={0}
                                                onClick={() => openEdit(med)}
                                                onKeyDown={(e) => {
                                                    if (e.key === 'Enter') {
                                                        e.preventDefault();
                                                        openEdit(med);
                                                    }
                                                }}
                                                className="border-b border-gray-100 dark:border-white/10 pb-2 flex justify-between items-center text-sm hover:bg-gray-50 dark:hover:bg-white/5 hover:shadow-sm transition-all duration-200 rounded-lg px-2 -mx-2 cursor-pointer"
                                            >
                                                {/* Left: Index, Type, Name */}
                                                <div className="flex items-center gap-4 min-w-0 flex-1">
                                                    <span className="text-gray-500 w-6 shrink-0 font-semibold text-[11px]">{index + 1}.</span>
                                                    <span className="bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-wide border border-gray-200 dark:border-white/10 uppercase shrink-0">
                                                        {(med.type || 'Tab').substring(0, 3)}
                                                    </span>
                                                    <span className="text-gray-900 dark:text-gray-100 font-semibold min-w-0 truncate whitespace-nowrap">{med.name}</span>
                                                </div>

                                                {/* Middle: Qty, Frequency, Instructions */}
                                                <div className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300 shrink-0 min-w-0">
                                                    <span className="font-semibold whitespace-nowrap">N-{med.quantity}</span>
                                                    <span className="text-gray-300 mx-2">|</span>
                                                    <span className="font-semibold text-blue-700 dark:text-blue-400 whitespace-nowrap">{med.frequency}</span>
                                                    <span className="text-gray-300 mx-2">|</span>
                                                    <span
                                                        className="italic truncate max-w-[120px] md:max-w-[200px] font-medium"
                                                        dir="auto"
                                                        title={getInstructionLabel(med.instructions)}
                                                    >
                                                        {getInstructionLabel(med.instructions)}
                                                    </span>
                                                </div>

                                                <div className="flex items-center ml-4">
                                                    <button
                                                        type="button"
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            openMedicineDeleteConfirm(med);
                                                        }}
                                                        className="text-red-500 hover:text-red-700 p-1 hover:bg-red-50 rounded-full transition-colors"
                                                        title={t('prescription.removeMedicine')}
                                                    >
                                                        &times;
                                                    </button>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                );
                            })()}

                            {
                                medicines.length === 0 && (
                                    <div className="text-center text-gray-400 mt-10 italic">
                                        {t('prescription.emptyMedicineList')}
                                    </div>
                                )
                            }

                        </div >
                    </div >

    </>
);

export default MedicineListSection;
