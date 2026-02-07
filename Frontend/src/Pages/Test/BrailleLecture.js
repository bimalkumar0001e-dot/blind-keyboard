import React, { useState, useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { updateLectureInfo } from '../../redux/actions';
import { BRAILLE_ALPHABET, dotsToKeys, getVoiceInstruction } from '../../utils/brailleMapping';
import { VoiceInstructor } from '../../utils/voiceInstructor';
import BeatLoader from "react-spinners/BeatLoader";
import { FiPlayCircle, FiPauseCircle, FiSkipForward, FiSkipBack, FiVolume2, FiMonitor } from 'react-icons/fi';

const BrailleLecture = ({ onCompletion, studentId }) => {
  const dispatch = useDispatch();
  const [voiceInstructor] = useState(new VoiceInstructor());
  
  // Lecture state
  const [lectureStarted, setLectureStarted] = useState(false);
  const [currentLetterIndex, setCurrentLetterIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [mode, setMode] = useState('automatic'); // 'automatic' or 'manual'
  
  // Analytics
  const [startTime, setStartTime] = useState(null);
  const [letterTimes, setLetterTimes] = useState([]);
  const [currentLetterStartTime, setCurrentLetterStartTime] = useState(null);
  
  // Get first 10 letters for teaching
  const letters = Object.keys(BRAILLE_ALPHABET).slice(0, 10);
  
  // UI State
  const [highContrast, setHighContrast] = useState(false);

  useEffect(() => {
    return () => {
      voiceInstructor.stop();
    };
  }, []);

  const startLecture = async () => {
    setLectureStarted(true);
    setStartTime(Date.now());
    setCurrentLetterStartTime(Date.now());
    
    await voiceInstructor.speakInstruction(
      "Welcome to the Braille alphabet lecture. You will learn the keyboard patterns for the first 10 letters of the alphabet. " +
      "Each letter has a unique pattern using the 8-key Braille keyboard. Listen carefully to each pattern."
    );
    
    setTimeout(() => {
      startLetter(0);
    }, 2000);
  };

  const startLetter = async (index) => {
    if (index >= letters.length) {
      completeLecture();
      return;
    }
    
    setIsPlaying(true);
    setCurrentLetterIndex(index);
    setCurrentLetterStartTime(Date.now());
    
    const letter = letters[index];
    const instruction = getVoiceInstruction(letter);
    
    // Play voice instruction
    await voiceInstructor.current.speak(instruction + ". Listen again.");
    
    if (mode === 'automatic' && isPlaying) {
       // Wait a bit then move to next (simulated flow)
       // In a real lecture, this would be tied to audio duration
       // For now, we'll just wait a fixed time
       setTimeout(() => {
           if(isPlaying) startLetter(index + 1);
       }, 5000);
    }
  };

  const togglePlayPause = () => {
     setIsPlaying(!isPlaying);
     if (!isPlaying) {
         startLetter(currentLetterIndex);
     } else {
         voiceInstructor.current.stop();
     }
  };

  const handleNext = () => {
      startLetter(currentLetterIndex + 1);
  };
  
  const handlePrev = () => {
      if (currentLetterIndex > 0) startLetter(currentLetterIndex - 1);
  };

  const nextLetter = () => {
    // Record time spent on current letter
    if (currentLetterStartTime) {
      const timeSpent = Date.now() - currentLetterStartTime;
      setLetterTimes(prev => [...prev, {
        letter: letters[currentLetterIndex],
        timeSpent
      }]);
    }
    
    const nextIndex = currentLetterIndex + 1;
    if (nextIndex < letters.length) {
      startLetter(nextIndex);
    } else {
      completeLecture();
    }
  };

  const previousLetter = () => {
    const prevIndex = currentLetterIndex - 1;
    if (prevIndex >= 0) {
      startLetter(prevIndex);
    }
  };

  const replayLetter = () => {
    startLetter(currentLetterIndex);
  };

  const completeLecture = async () => {
    const endTime = Date.now();
    const duration = endTime - startTime;
    
    await voiceInstructor.current.speakInstruction("Lecture completed. Proceeding to training.");
    
    // Store lecture stats including studentId
    const lectureData = {
      type: 'lecture',
      completed: true,
      duration: duration,
      lettersReviewed: letters.length,
      studentId: studentId || 'current_student',
      timestamp: new Date().toISOString()
    };

    dispatch({
      type: 'UPDATE_BRAILLE_TRAINING',
      payload: {
        lecture: lectureData,
        currentPhase: 'letter' // Or whatever next phase is intended per local state, but parent handles phase switching mostly.
      }
    });

    if (onCompletion) {
      onCompletion();
    }
  };

  // Theme
  const contrastClass = highContrast ? 'bg-black text-yellow-200' : 'bg-gray-50 text-gray-900';
  const cardClass = highContrast ? 'bg-gray-900 border-gray-700' : 'bg-white shadow-lg';
  const buttonClass = highContrast 
      ? 'bg-yellow-400 text-black hover:bg-yellow-300' 
      : 'bg-blue-600 text-white hover:bg-blue-700';
  
  const currentLetter = letters[currentLetterIndex];
  const progress = ((currentLetterIndex + 1) / letters.length) * 100;

  if (!lectureStarted) {
      return (
        <div className={`min-h-screen p-6 font-sans flex flex-col items-center justify-center ${contrastClass}`}>
            <div className={`${cardClass} rounded-2xl p-12 max-w-2xl w-full text-center transition-all`}>
                <div className="mb-6 flex justify-center">
                    <div className={`p-6 rounded-full ${highContrast ? 'bg-gray-800 text-yellow-400' : 'bg-blue-50 text-blue-600'}`}>
                        <FiMonitor size={64} />
                    </div>
                </div>
                <h2 className="text-3xl font-bold mb-4">Braille Interactive Lecture</h2>
                <p className={`mb-8 double-space text-lg ${highContrast ? 'text-gray-300' : 'text-gray-600'}`}>
                    Welcome to the Braille alphabet lecture. You will learn the keyboard patterns for the first 10 letters of the alphabet. 
                    Listen carefully as each letter's pattern is explained.
                </p>
                <div className="flex flex-col gap-4 max-w-xs mx-auto">
                    <button 
                        onClick={startLecture}
                        className={`text-lg font-bold py-4 px-8 rounded-xl transition duration-300 transform hover:scale-105 ${buttonClass}`}
                    >
                        Start Lecture
                    </button>
                    <button 
                        onClick={() => setHighContrast(!highContrast)} 
                        className={`text-sm font-medium py-2 ${highContrast ? 'text-yellow-400' : 'text-gray-500 hover:text-blue-600'}`}
                    >
                        {highContrast ? 'Switch to Standard View' : 'Switch to High Contrast'}
                    </button>
                </div>
            </div>
        </div>
      );
  }

  return (
    <div className={`min-h-screen p-6 font-sans ${contrastClass}`}>
        <div className="max-w-4xl mx-auto">
            {/* Header */}
            <div className="flex justify-between items-center mb-8">
                <h2 className="text-2xl font-bold">Braille Alphabet Lecture</h2>
                <button 
                onClick={() => setHighContrast(!highContrast)} 
                className={`px-3 py-1 rounded border text-sm transition-colors ${highContrast ? 'border-yellow-400 text-yellow-400' : 'border-gray-300 text-gray-600'}`}
                >
                {highContrast ? 'Standard' : 'Contrast'}
                </button>
            </div>

            {/* Main Visual Content */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-8">
                {/* Visual Representation */}
                <div className={`${cardClass} rounded-2xl p-12 flex flex-col items-center justify-center aspect-square md:aspect-auto`}>
                    <div className="text-9xl font-black mb-8">{currentLetter ? currentLetter.toUpperCase() : '?'}</div>
                    <div className={`text-xl font-bold ${highContrast ? 'text-gray-400' : 'text-gray-500'}`}>Letter {currentLetter ? currentLetter.toUpperCase() : ''}</div>
                </div>

                {/* Controls & Info */}
                <div className="flex flex-col gap-6">
                    <div className={`${cardClass} rounded-2xl p-6 flex-1`}>
                        <h3 className="text-lg font-bold mb-4">Pattern Instructions</h3>
                         <div className={`p-4 rounded-lg mb-4 text-lg leading-relaxed ${highContrast ? 'bg-gray-800 text-yellow-100' : 'bg-blue-50 text-blue-800'}`}>
                             {currentLetter ? getVoiceInstruction(currentLetter) : "Listen to the instruction..."}
                         </div>
                    </div>

                    <div className={`${cardClass} rounded-2xl p-6`}>
                         <div className="flex justify-between items-center mb-4">
                             <span className="text-sm font-bold uppercase text-gray-500">Lecture Progress</span>
                             <span className="font-bold">{Math.round(progress)}%</span>
                         </div>
                         <div className="w-full bg-gray-200 rounded-full h-2 mb-6">
                            <div className={`h-2 rounded-full transition-all duration-500 ${highContrast ? 'bg-yellow-500' : 'bg-blue-600'}`} style={{ width: `${progress}%` }}></div>
                        </div>

                         <div className="flex justify-center items-center gap-6">
                             <button onClick={handlePrev} disabled={currentLetterIndex === 0} className="p-3 rounded-full hover:bg-gray-100 disabled:opacity-30 transition-colors">
                                 <FiSkipBack size={24} />
                             </button>
                             <button onClick={togglePlayPause} className={`p-4 rounded-full transition-transform hover:scale-105 ${buttonClass}`}>
                                 {isPlaying ? <FiPauseCircle size={32} /> : <FiPlayCircle size={32} />}
                             </button>
                             <button onClick={handleNext} disabled={currentLetterIndex === letters.length - 1} className="p-3 rounded-full hover:bg-gray-100 disabled:opacity-30 transition-colors">
                                 <FiSkipForward size={24} />
                             </button>
                         </div>
                    </div>
                </div>
            </div>
        </div>
    </div>
  );
};

export default BrailleLecture;
