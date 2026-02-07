import React, { useState, useEffect, useRef } from 'react';
import BeatLoader from "react-spinners/BeatLoader";
import { FiPlayCircle, FiCheckCircle, FiHelpCircle, FiClock, FiTarget } from 'react-icons/fi';

const DemoTest = ({ onCompletion, title }) => {
    const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
    const [selectedOption, setSelectedOption] = useState('');
    const [showQuestions, setShowQuestions] = useState(false);
    const [startTimes, setStartTimes] = useState([]);
    const [elapsedTimes, setElapsedTimes] = useState([]);
    const [questions, setQuestions] = useState([]);
    const [score, setScore] = useState(0);
    const [loadingState, setLoadingState] = useState(false);
    const [totalTimeElapsed, setTotalTimeElapsed] = useState(0);
    
    // UI State
    const [highContrast, setHighContrast] = useState(false);

    const questionButtonRef = useRef(null);

    useEffect(() => {
        handleFetchQuestions();
    }, []);

    const handleFetchQuestions = async () => {
        setLoadingState(true);
        try {
            const hardcodedQuestions = [
                {
                    question: "What is the capital of India?",
                    options: ["Mumbai", "New Delhi", "Chennai", "Kolkata", "Next"],
                    correct: "New Delhi"
                },
                {
                    question: "Who is the Prime Minister of India?",
                    options: ["Rahul Gandhi", "Narendra Modi", "Amit Shah", "Manmohan Singh", "Next"],
                    correct: "Narendra Modi"
                }
            ];
            setQuestions(hardcodedQuestions);
            setStartTimes(Array(hardcodedQuestions.length).fill(null));
            setElapsedTimes(Array(hardcodedQuestions.length).fill(0));
        } catch (error) {
            console.error('Failed to fetch questions:', error);
        } finally {
            setLoadingState(false);
        }
    };

    useEffect(() => {
        let interval;
        if (showQuestions) {
            interval = setInterval(() => {
                setElapsedTimes((prevElapsedTimes) => {
                    const updatedElapsedTimes = prevElapsedTimes.map((time, index) =>
                        currentQuestionIndex === index ? time + 1000 : time
                    );
                    const total = updatedElapsedTimes.reduce((acc, cur) => acc + cur, 0);
                    setTotalTimeElapsed(total);
                    return updatedElapsedTimes;
                });
            }, 1000);
        }
        return () => clearInterval(interval);
    }, [showQuestions, currentQuestionIndex]);

    useEffect(() => {
        if (questionButtonRef.current) {
            questionButtonRef.current.focus();
        }
    }, [currentQuestionIndex]);

    const startQuestions = () => {
        setShowQuestions(true);
        const updatedStartTimes = startTimes.map((time, index) =>
            index === currentQuestionIndex ? new Date().getTime() : time
        );
        setStartTimes(updatedStartTimes);
    };

    const finishQuestions = () => {
        const timeTaken = Math.round(totalTimeElapsed / 1000);
        
        // Dispatch demo results if needed, though usually demo data isn't saved to main redux flow in same way
        // But for consistency we might want to log it if we add a 'demo' field to reducer later.
        
        onCompletion(timeTaken, score);
        setShowQuestions(false);
        // setShowLecture(true) removed as we handle navigation in parent
    };

    const handleNextQuestion = () => {
        const nextIndex = currentQuestionIndex + 1;
        if (selectedOption === questions[currentQuestionIndex].correct) {
            setScore((prevScore) => prevScore + 1);
        }
        if (nextIndex < questions.length) {
            setCurrentQuestionIndex(nextIndex);
            setSelectedOption('');
            const updatedStartTimes = startTimes.map((time, index) =>
                index === nextIndex ? new Date().getTime() : time
            );
            setStartTimes(updatedStartTimes);
        } else {
            finishQuestions();
        }
    };

    const handleOptionSelect = (option) => {
        if (option === "Next") {
            handleNextQuestion();
        } else {
            setSelectedOption(option);
        }
    };

    const formatTime = (time) => {
        const seconds = Math.floor(time / 1000) % 60;
        const minutes = Math.floor(time / 60000);
        return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
    };

    const handleKeyDown = (event) => {
        if (event.key === 'Tab' && showQuestions) {
            event.preventDefault();
            handleNextQuestion();
        } else if (event.key === 'ArrowRight') {
            event.preventDefault();
            handleNextQuestion();
        } else if (event.key === 'ArrowLeft' && currentQuestionIndex > 0) {
            event.preventDefault();
            setCurrentQuestionIndex(currentQuestionIndex - 1);
            setSelectedOption('');
            const updatedStartTimes = startTimes.map((time, index) =>
                index === currentQuestionIndex - 1 ? new Date().getTime() : time
            );
            setStartTimes(updatedStartTimes);
        }
    };

    useEffect(() => {
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [showQuestions, currentQuestionIndex]);

    const contrastClass = highContrast ? 'bg-black text-yellow-200' : 'bg-gray-50 text-gray-900';
    const cardClass = highContrast ? 'bg-gray-900 border-gray-700' : 'bg-white shadow-lg';
    
    const progress = questions.length > 0 ? ((currentQuestionIndex) / questions.length) * 100 : 0;

    if (loadingState) {
        return (
            <div className={`flex justify-center items-center h-screen ${contrastClass}`}>
                <BeatLoader color={highContrast ? "#FBBF24" : "#2563EB"} loading={loadingState} size={15} />
            </div>
        );
    }

    return (
        <div className={`min-h-screen p-6 font-sans ${contrastClass}`}>
             <div className="flex justify-between items-center mb-8">
                 <h2 className="text-3xl font-bold">{title || 'Demo Knowledge Check'}</h2>
                 <button 
                    onClick={() => setHighContrast(!highContrast)} 
                    className={`px-4 py-2 rounded-lg font-medium transition-colors ${highContrast ? 'bg-yellow-400 text-black' : 'bg-blue-600 text-white hover:bg-blue-700'}`}
                 >
                    {highContrast ? 'Standard View' : 'High Contrast'}
                 </button>
             </div>

            {!showQuestions ? (
                <div className={`${cardClass} rounded-2xl p-12 max-w-2xl mx-auto text-center`}>
                    <div className="mb-6 flex justify-center">
                        <div className={`p-6 rounded-full ${highContrast ? 'bg-gray-800 text-yellow-400' : 'bg-blue-50 text-blue-600'}`}>
                            <FiPlayCircle size={64} />
                        </div>
                    </div>
                    <h3 className="text-2xl font-bold mb-4">Ready to start?</h3>
                    <p className={`mb-8 text-lg ${highContrast ? 'text-gray-300' : 'text-gray-600'}`}>
                        This demo assesses your basic knowledge before we begin the Braille training.
                        There are {questions.length} questions.
                    </p>
                    <button
                        onClick={startQuestions}
                        className={`text-lg font-bold py-4 px-8 rounded-xl transition duration-300 transform hover:scale-105 ${
                            highContrast 
                            ? 'bg-yellow-400 text-black hover:bg-yellow-300' 
                            : 'bg-blue-600 text-white hover:bg-blue-700 shadow-blue-200 shadow-xl'
                        }`}
                    >
                        Start Assessment
                    </button>
                </div>
            ) : (
                <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div className={`md:col-span-2 ${cardClass} rounded-2xl p-8 flex flex-col relative`}>
                        <div className="flex justify-between items-center mb-6">
                            <span className={`text-sm font-bold uppercase tracking-wider ${highContrast ? 'text-yellow-600' : 'text-blue-600'}`}>
                                Question {currentQuestionIndex + 1} of {questions.length}
                            </span>
                            <div className="flex items-center gap-2">
                                <FiClock />
                                <span className="font-mono">{formatTime(totalTimeElapsed)}</span>
                            </div>
                        </div>

                        <h3 className="text-2xl font-bold mb-8 leading-relaxed">
                            {questions[currentQuestionIndex].question}
                        </h3>

                        <div className="space-y-4 mb-8">
                            {questions[currentQuestionIndex].options.map((option, idx) => {
                                if (option === "Next") return null;
                                const isSelected = selectedOption === option;
                                
                                return (
                                    <button
                                        key={idx}
                                        onClick={() => handleOptionSelect(option)}
                                        className={`w-full text-left p-4 rounded-xl border-2 transition-all duration-200 flex items-center gap-4 group ${
                                            isSelected 
                                                ? (highContrast ? 'bg-yellow-900 border-yellow-400 text-yellow-100' : 'bg-blue-50 border-blue-500 text-blue-700') 
                                                : (highContrast ? 'bg-gray-800 border-gray-700 hover:border-gray-500' : 'bg-white border-gray-200 hover:border-blue-200 hover:bg-gray-50')
                                        }`}
                                    >
                                        <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${
                                            isSelected
                                                ? (highContrast ? 'border-yellow-400 bg-yellow-400' : 'border-blue-500 bg-blue-500')
                                                : 'border-gray-300'
                                        }`}>
                                            {isSelected && <div className="w-2.5 h-2.5 bg-white rounded-full" />}
                                        </div>
                                        <span className="text-lg font-medium">{option}</span>
                                    </button>
                                );
                            })}
                        </div>

                        <div className="mt-auto flex justify-end">
                            <button
                                id="nextButton"
                                onClick={handleNextQuestion}
                                disabled={!selectedOption}
                                className={`py-3 px-8 rounded-xl font-bold transition-all duration-300 ${
                                    !selectedOption 
                                        ? 'bg-gray-200 text-gray-400 cursor-not-allowed' 
                                        : (highContrast ? 'bg-yellow-400 text-black hover:bg-yellow-300' : 'bg-blue-600 text-white hover:bg-blue-700 transform hover:translate-x-1')
                                }`}
                            >
                                {currentQuestionIndex === questions.length - 1 ? 'Finish' : 'Next Question'}
                            </button>
                        </div>
                    </div>

                    <div className="space-y-6">
                        <div className={`${cardClass} rounded-2xl p-6`}>
                            <h4 className="font-bold mb-4 flex items-center gap-2">
                                <FiTarget /> Progress
                            </h4>
                            <div className="relative pt-1">
                                <div className="flex mb-2 items-center justify-between">
                                    <div className="text-xs font-semibold py-1 px-2 uppercase rounded-full text-blue-600 bg-blue-200">
                                        {Math.round(progress)}%
                                    </div>
                                </div>
                                <div className="overflow-hidden h-2 mb-4 text-xs flex rounded bg-gray-200">
                                    <div style={{ width: `${progress}%` }} className={`shadow-none flex flex-col text-center whitespace-nowrap text-white justify-center ${highContrast ? 'bg-yellow-500' : 'bg-blue-500'}`}></div>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4 mt-4 text-center">
                                <div className="p-3 bg-gray-100 rounded-lg dark:bg-gray-800">
                                    <div className="text-2xl font-bold">{score}</div>
                                    <div className="text-xs uppercase text-gray-500">Score</div>
                                </div>
                                <div className="p-3 bg-gray-100 rounded-lg dark:bg-gray-800">
                                    <div className="text-2xl font-bold">{questions.length - currentQuestionIndex}</div>
                                    <div className="text-xs uppercase text-gray-500">Remaining</div>
                                </div>
                            </div>
                        </div>

                        <div className={`${cardClass} rounded-2xl p-6`}>
                             <h4 className="font-bold mb-4 flex items-center gap-2">
                                <FiHelpCircle /> Tips
                            </h4>
                            <ul className={`text-sm space-y-2 ${highContrast ? 'text-gray-400' : 'text-gray-600'}`}>
                                <li>• Select the best answer for each question.</li>
                                <li>• Use <kbd className="px-1 py-0.5 rounded bg-gray-200 text-black text-xs">Tab</kbd> to navigate options.</li>
                                <li>• Press <kbd className="px-1 py-0.5 rounded bg-gray-200 text-black text-xs">Enter</kbd> to confirm selection.</li>
                                <li>• Your score will be calculated at the end.</li>
                            </ul>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DemoTest;
