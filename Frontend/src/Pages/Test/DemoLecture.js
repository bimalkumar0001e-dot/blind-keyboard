import React, { useState } from 'react';
import { FiBookOpen, FiClock, FiGlobe } from 'react-icons/fi';

const DemoLecture = ({ onCompletion }) => { // Accept onCompletion prop if integrated later
    const [isRead, setIsRead] = useState(false);

    const handleFinish = () => {
        setIsRead(true);
        if(onCompletion) onCompletion();
    };

    return (
        <div className="min-h-screen bg-gray-50 p-6 flex flex-col items-center justify-center font-sans">
             {/* Header with Exit controls if needed, but for now simple centered card */}
             
            <div className="max-w-3xl w-full bg-white rounded-2xl shadow-xl overflow-hidden animate-fade-in-up">
                <div className="bg-blue-600 p-8 text-white relative overflow-hidden">
                     {/* Decorative background element */}
                     <div className="absolute top-0 right-0 w-64 h-64 bg-white opacity-10 rounded-full -mr-16 -mt-16 pointer-events-none"></div>
                     
                     <div className="flex items-center gap-3 mb-4 opacity-80 relative z-10">
                         <FiBookOpen size={20}/>
                         <span className="font-bold uppercase tracking-wider text-sm">Demo Content</span>
                     </div>
                     <h2 className="text-4xl font-bold mb-2">Introduction to India</h2>
                     <div className="flex gap-6 mt-4 opacity-80 text-sm font-medium">
                         <div className="flex items-center gap-2"><FiClock /> 2 min read</div>
                         <div className="flex items-center gap-2"><FiGlobe /> Culture & History</div>
                     </div>
                </div>
                
                <div className="p-8 md:p-12">
                    <p className="text-xl text-gray-700 leading-relaxed mb-8 first-letter:text-5xl first-letter:font-bold first-letter:text-blue-600 first-letter:mr-3 first-letter:float-left">
                        India, a country known for its rich cultural heritage and historical significance, is a land of diverse traditions and practices. It is the second most populous country in the world, with a long history of civilization, from the ancient Indus Valley to modern times.
                    </p>
                    
                    <div className="grid md:grid-cols-2 gap-8 mb-8">
                        <div className="bg-gray-50 p-6 rounded-xl border-l-4 border-orange-400">
                             <h3 className="font-bold text-gray-900 mb-2">Diversity</h3>
                             <p className="text-gray-600">India boasts a variety of languages, religions, and cuisines, making it a vibrant and dynamic nation.</p>
                        </div>
                        <div className="bg-gray-50 p-6 rounded-xl border-l-4 border-green-500">
                             <h3 className="font-bold text-gray-900 mb-2">Heritage</h3>
                             <p className="text-gray-600">A unique blend of the traditional and contemporary defines its global influence today.</p>
                        </div>
                    </div>

                    <p className="text-lg text-gray-700 leading-relaxed mb-10">
                        In this demo lecture, we explored fundamental aspects of India's history. This content serves as a placeholder to demonstrate the reading interface.
                    </p>

                    <div className="flex justify-end pt-6 border-t border-gray-100">
                        <button 
                            onClick={handleFinish}
                            className={`px-8 py-3 rounded-xl font-bold transition-all transform hover:scale-105 ${isRead ? 'bg-green-100 text-green-700 cursor-default' : 'bg-blue-600 text-white hover:bg-blue-700 shadow-lg shadow-blue-200'}`}
                        >
                            {isRead ? 'Completed ✓' : 'Finish Reading'}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default DemoLecture;
