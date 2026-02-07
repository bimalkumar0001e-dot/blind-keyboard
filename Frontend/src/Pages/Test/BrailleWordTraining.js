import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import { BRAILLE_ALPHABET, getBraillePattern, isCorrectPattern, dotsToKeys, getRandomWord } from '../../utils/brailleMapping';
import { VoiceInstructor } from '../../utils/voiceInstructor';
import BeatLoader from "react-spinners/BeatLoader";
import { FiVolume2, FiRepeat, FiSkipForward, FiPause, FiBarChart2, FiMic, FiMicOff, FiMonitor } from 'react-icons/fi';

const BrailleWordTraining = ({ onComplete, studentId, sessionNumber = 1 }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const voiceInstructor = useRef(new VoiceInstructor());
  const beepAudioRef = useRef(null);
  const [loadingState, setLoadingState] = useState(false);
  const [showBeep, setShowBeep] = useState(false);
  const [audioInstructionReady, setAudioInstructionReady] = useState(false);
  
  // Orbit Reader 40 specific key mapping
  const ORBIT_READER_LETTER_MAPPING = {
    'a': 'a', 'b': 'b', 'c': 'c', 'd': 'd', 'e': 'e', 'f': 'f',
    'g': 'g', 'h': 'h', 'i': 'i', 'j': 'j', 'k': 'k', 'l': 'l',
    'm': 'm', 'n': 'n', 'o': 'o', 'p': 'p', 'q': 'q', 'r': 'r',
    's': 's', 't': 't', 'u': 'u', 'v': 'v', 'w': 'w', 'x': 'x',
    'y': 'y', 'z': 'z'
  };
  
  const BRAILLE_KEYS = ['f', 'd', 's', 'a', 'j', 'k', 'l', ';'];
  
  // Training state
  const SESSION_WORDS = useMemo(() => [
    ['bad', 'fee'], // Session 1
    ['cab', 'bed'] // Session 2
  ], []); // Constant definition
  
  const [sessionIndex, setSessionIndex] = useState(sessionNumber - 1);
  const [words, setWords] = useState(SESSION_WORDS[sessionNumber - 1] || SESSION_WORDS[0]); 
  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [showSession2Prompt, setShowSession2Prompt] = useState(false);
  const [currentWord, setCurrentWord] = useState('');
  const [currentLetterIndex, setCurrentLetterIndex] = useState(0);
  const [typedWord, setTypedWord] = useState('');
  const [wordsCompleted, setWordsCompleted] = useState(0);
  const [totalWords] = useState(2); // Limited to 2 words for this training
  
  // Input state
  const [pressedKeys, setPressedKeys] = useState(new Set());
  const [keydownEvents, setKeydownEvents] = useState(new Set());
  const [isInputActive, setIsInputActive] = useState(true);
  const [isWaitingForInput, setIsWaitingForInput] = useState(true);
  
  // Analytics
  const [wordStats, setWordStats] = useState({});
  const [deviceUsageStats, setDeviceUsageStats] = useState({});
  const [startTime, setStartTime] = useState(null);
  const [letterStartTime, setLetterStartTime] = useState(null);
  const [attemptsHistory, setAttemptsHistory] = useState([]); // Flat history for UI feed

  // UI state
  const [isComplete, setIsComplete] = useState(false);
  const [isStartingWord, setIsStartingWord] = useState(false);
  
  // Dashboard settings
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [highContrast, setHighContrast] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const brailleInputRef = useRef(null);

  // Mode navigation handler
  const handleModeChange = (e) => {
    const value = e.target.value;
    if (value === 'Alphabet Learning' || value === 'Letter Training') {
      navigate('/letter-training');
    } else if (value === 'Word Practice' || value === 'Word Training') {
      navigate('/word-training');
    } else if (value === 'Test' || value === 'Timed Challenge') {
      navigate('/test');
    } else if (value === 'Sentence Mode') {
      navigate('/sentence-mode'); // If you have a sentence mode page, otherwise adjust as needed
    }
  };

  const startNewWord = useCallback(async () => {
    if (isStartingWord) return;
    
    setIsStartingWord(true);
    const word = words[currentWordIndex];
    if (!word) {
      setIsStartingWord(false);
      return;
    }
    
    setCurrentWord(word);
    setCurrentLetterIndex(0);
    setTypedWord('');
    setStartTime(Date.now());
    setLetterStartTime(Date.now());
    setIsWaitingForInput(false);
    
    // Initialize stats
    setWordStats(prev => ({
      ...prev,
      [word]: {
        attempts: (prev[word]?.attempts || 0) + 1,
        startTime: Date.now(),
        letterTimes: [],
        errors: [],
        completed: false
      }
    }));
    
    setDeviceUsageStats(prev => ({
      ...prev,
      [word]: {
        letters: {},
        standardKeyboard: 0,
        orbitReader: 0,
        letterAttempts: []
      }
    }));
    
    // Voice Instructions
    if (voiceEnabled) {
      await voiceInstructor.current.speakWordInstruction(word);
      await new Promise(resolve => setTimeout(resolve, 500));
      
      const firstLetterPattern = getBraillePattern(word[0]);
      const firstLetterKeys = firstLetterPattern.join(', ');
      await voiceInstructor.current.speak(`Type letter ${word[0].toUpperCase()}, keys ${firstLetterKeys}.`);
      setAudioInstructionReady(false);
      setTimeout(() => setAudioInstructionReady(true), 0);
    } else {
      setAudioInstructionReady(false);
      setTimeout(() => setAudioInstructionReady(true), 0);
    }

    setIsStartingWord(false);
  }, [isStartingWord, voiceEnabled, currentWordIndex, words]);

  useEffect(() => {
    if (audioInstructionReady) {
      setShowBeep(true);
      if (beepAudioRef.current) {
        beepAudioRef.current.currentTime = 0;
        beepAudioRef.current.play();
      }
      setTimeout(() => {
        setShowBeep(false);
        setIsWaitingForInput(true);
        setAudioInstructionReady(false);
      }, 600);
    }
  }, [audioInstructionReady]);

  const completeWord = useCallback(() => {
    if (isStartingWord) return;
    
    const wordEndTime = Date.now();
    const totalWordTime = wordEndTime - startTime;
    
    setWordStats(prev => ({
      ...prev,
      [currentWord]: {
        ...prev[currentWord],
        timeSpent: totalWordTime,
        completed: true
      }
    }));
    
    setWordsCompleted(prev => prev + 1);
    
    if (currentWordIndex < words.length - 1) {
        setCurrentWordIndex(prev => prev + 1);
    } else {
        if (sessionIndex === 0) {
          dispatch({ 
            type: 'BRAILLE_WORD_SESSION_COMPLETE',
            payload: { sessionIndex: 0, stats: wordStats } 
          });
          
          if (onComplete) { 
             onComplete({ sessionIndex: 0, stats: wordStats });
          } else {
             setShowSession2Prompt(true); 
          }
          
        } else if (sessionIndex === 1) {
          dispatch({ 
            type: 'BRAILLE_WORD_SESSION_COMPLETE',
            payload: { sessionIndex: 1, stats: wordStats } 
          });
          
          if (onComplete) {
             onComplete({ sessionIndex: 1, stats: wordStats });
          } else {
             dispatch({ type: 'UPDATE_BRAILLE_TRAINING_PHASE', payload: 'test' });
          }
        }
    }
  }, [currentWord, startTime, isStartingWord, currentWordIndex, words, sessionIndex, dispatch, onComplete, wordStats]);

  useEffect(() => {
     if (currentWordIndex > 0 && currentWordIndex < words.length) {
         const timer = setTimeout(() => {
             startNewWord();
         }, 1000);
         return () => clearTimeout(timer);
     }
  }, [currentWordIndex, words]);

  useEffect(() => {
    const targetWords = SESSION_WORDS[sessionIndex];
    if (words[0] !== targetWords[0] || words[1] !== targetWords[1]) {
       setWords(targetWords);
       setCurrentWordIndex(0);
       setWordsCompleted(0);
    }
  }, [sessionIndex, SESSION_WORDS, words]);

  useEffect(() => {
    const initializeTraining = async () => {
      setLoadingState(true);
      if (voiceEnabled) {
        await voiceInstructor.current.speak("Braille word training. I will say a word, type each letter.");
      }
      setLoadingState(false);
      startNewWord();
    };
    
    initializeTraining();
    
    return () => {
       // Cleanup if needed
    };
  }, []);

  useEffect(() => {
    if (!isPaused && brailleInputRef.current) {
        brailleInputRef.current.focus();
    }
  }, [isPaused, currentWord, currentLetterIndex]);

  // Effect to update words when sessionNumber changes
  useEffect(() => {
    const idx = (sessionNumber - 1) >= 0 ? (sessionNumber - 1) : 0;
    setSessionIndex(idx);
    setWords(SESSION_WORDS[idx] || SESSION_WORDS[0]);
    // Also reset any other state if needed when session changes dynamically
    setCurrentWordIndex(0);
    setWordsCompleted(0);
    // ...
  }, [sessionNumber, SESSION_WORDS]);

  const validateWithKeydownEvents = useCallback(async (keydownEventsToValidate) => {
    const currentLetter = currentWord[currentLetterIndex];
    const timeTaken = Date.now() - letterStartTime;
    
    const actualKeys = Array.from(keydownEventsToValidate);
    let isCorrect = false;
    let deviceUsed = '';
    
    const expectedOrbitKey = ORBIT_READER_LETTER_MAPPING[currentLetter.toLowerCase()];
    const isOrbitReaderInput = actualKeys.length === 1 && actualKeys[0] === expectedOrbitKey;
    
    const brailleKeys = ['f', 'd', 's', 'a', 'j', 'k', 'l', ';'];
    const isStandardInput = actualKeys.every(key => brailleKeys.includes(key));
    const isCorrectStandardPattern = isStandardInput && isCorrectPattern(actualKeys, currentLetter);
    
    if (isOrbitReaderInput) {
      isCorrect = true;
      deviceUsed = 'orbitReader';
    } else if (isCorrectStandardPattern) {
      isCorrect = true;
      deviceUsed = 'standardKeyboard';
    } else {
      isCorrect = false;
      if (actualKeys.length === 1 && ORBIT_READER_LETTER_MAPPING[actualKeys[0]]) {
        deviceUsed = 'orbitReader';
      } else if (isStandardInput) {
        deviceUsed = 'standardKeyboard';
      } else {
        deviceUsed = 'unknown';
      }
    }

    const attemptData = {
        correct: isCorrect,
        letter: currentLetter,
        word: currentWord,
        keys: actualKeys,
        timestamp: Date.now(),
        device: deviceUsed
    };

    setAttemptsHistory(prev => [attemptData, ...prev.slice(0, 19)]);
    
    if (isCorrect) {
      setTypedWord(prev => prev + currentLetter);
      
      setWordStats(prev => ({
        ...prev,
        [currentWord]: {
          ...prev[currentWord],
          letterTimes: [...(prev[currentWord]?.letterTimes || []), timeTaken]
        }
      }));

      setDeviceUsageStats(prev => ({
        ...prev,
        [currentWord]: {
          ...prev[currentWord],
          letterAttempts: [...(prev[currentWord]?.letterAttempts || []), attemptData],
          [deviceUsed]: (prev[currentWord]?.[deviceUsed] || 0) + 1
        }
      }));
      
      setPressedKeys(new Set());
      setKeydownEvents(new Set());
      
      if (currentLetterIndex < currentWord.length - 1) {
        const nextIdx = currentLetterIndex + 1;
        setCurrentLetterIndex(nextIdx);
        setLetterStartTime(Date.now());
        const nextLetter = currentWord[nextIdx];
        
        if (voiceEnabled) {
             const nextPattern = getBraillePattern(nextLetter);
             const nextKeys = nextPattern.join(', ');
             await voiceInstructor.current.speak(`Correct. Next, ${nextLetter.toUpperCase()}, keys ${nextKeys}.`);
        }
        
        setAudioInstructionReady(false);
        setTimeout(() => setAudioInstructionReady(true), 0);
      } else {
        completeWord();
      }
    } else {
      const expectedPattern = getBraillePattern(currentLetter);
      
      setWordStats(prev => ({
        ...prev,
        [currentWord]: {
          ...prev[currentWord],
          errors: [...(prev[currentWord]?.errors || []), attemptData]
        }
      }));

      if (voiceEnabled) {
          await voiceInstructor.current.speak(`Incorrect. Letter ${currentLetter.toUpperCase()} needs pattern ${expectedPattern.join(', ')}.`);
      }
      
      setTimeout(() => {
        setPressedKeys(new Set());
        setKeydownEvents(new Set());
        setIsWaitingForInput(true);
      }, 1000);
    }
  }, [currentWord, currentLetterIndex, letterStartTime, voiceEnabled, completeWord]);

  const handleKeyDown = (event) => {
    if (isPaused || !isInputActive || isComplete || isStartingWord || !isWaitingForInput) return;

    let key = event.key;
    if (key === ':' || key === ';') key = ';';
    else key = key.toLowerCase();

    if (BRAILLE_KEYS.includes(key)) {
      event.preventDefault();
      setPressedKeys(prev => new Set([...prev, key]));
      setKeydownEvents(prev => new Set([...prev, key]));
    }
  };

  const handleKeyUp = (event) => {
    if (isPaused || !isInputActive || isComplete || isStartingWord || !isWaitingForInput) return;

    let key = event.key;
    if (key === ':' || key === ';') key = ';';
    else key = key.toLowerCase();

    if (BRAILLE_KEYS.includes(key) || event.key === "Unidentified") {
      event.preventDefault();
      setTimeout(() => {
        setKeydownEvents(currentEvents => {
          if (currentEvents.size > 0) {
            validateWithKeydownEvents(currentEvents);
            return new Set(); // Clear events after validation
          }
          return currentEvents;
        });
      }, 150); // Increased debounce time
    }
    
    setPressedKeys(prev => {
        const newSet = new Set([...prev]);
        newSet.delete(key);
        return newSet;
    });
  };

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp]);

  const completeTraining = () => {
    setIsComplete(true);
    setIsInputActive(false);
    
    const allWords = Object.keys(wordStats);
    const totalTime = allWords.reduce((sum, word) => sum + (wordStats[word].timeSpent || 0), 0);
    const totalErrors = allWords.reduce((sum, word) => sum + (wordStats[word].errors?.length || 0), 0);
    const averageTimePerWord = allWords.length ? totalTime / allWords.length : 0;
    
    if (voiceEnabled) {
        voiceInstructor.current.speak(`Training Complete. You practiced ${allWords.length} words.`);
    }

    const trainingData = {
      type: 'word',
      completed: true,
      totalTime,
      totalErrors,
      averageTimePerWord,
      wordsCompleted: allWords.length,
      wordStats,
      deviceUsageStats,
      studentId,
      timestamp: new Date().toISOString()
    };
    
    dispatch({
      type: 'UPDATE_BRAILLE_TRAINING',
      payload: {
        wordTraining: trainingData,
        currentPhase: 'completed' 
      }
    });

    if (onComplete) {
      setTimeout(() => onComplete(trainingData), 2000);
    }
  };

  const getAccuracy = () => {
    let totalAttempts = 0;
    let totalCorrect = 0;
    const histCorrect = attemptsHistory.filter(a => a.correct).length;
    const histTotal = attemptsHistory.length;
    return histTotal ? Math.round((histCorrect / histTotal) * 100) : 100;
  };

  const getAvgTimePerLetter = () => {
     return 0;
  };

  const BrailleDot = ({ filled }) => (
    <div className={`w-3 h-3 md:w-4 md:h-4 rounded-full border-2 mx-1 my-0.5 ${filled ? 'bg-blue-600 border-blue-700' : 'bg-white border-gray-300'}`}/>
  );

  const BraillePatternDisplay = ({ pattern }) => {
    const filled = new Set(pattern);
    return (
      <div className="flex flex-col items-center">
        <div className="flex flex-row">
          {[1,2,3,4].map(i => <BrailleDot key={i} filled={filled.has(i)} />)}
        </div>
        <div className="flex flex-row">
          {[5,6,7,8].map(i => <BrailleDot key={i} filled={filled.has(i)} />)}
        </div>
      </div>
    );
  };

  const currentLetterChar = currentWord[currentLetterIndex] || '';
  const currentPattern = currentLetterChar ? getBraillePattern(currentLetterChar) : [];

  const contrastClass = highContrast ? 'bg-black text-yellow-200' : 'bg-gray-50 text-gray-900';
  const cardClass = highContrast ? 'bg-gray-900 border-gray-700' : 'bg-white shadow-lg';

  if (loadingState) {
    return (
      <div className="flex justify-center items-center h-64">
        <BeatLoader color="#2563EB" />
      </div>
    );
  }

  if (isComplete) {
    return (
        <div className="text-center p-8 bg-white rounded-xl shadow-lg max-w-2xl mx-auto mt-10">
            <h2 className="text-3xl font-bold text-green-600 mb-6">Word Training Complete!</h2>
            <p className="mb-6">You practiced {wordsCompleted} words.</p>
            <div className={`p-4 rounded-lg mb-4 ${highContrast ? 'bg-gray-800' : 'bg-green-50'}`}>
                <div className="text-2xl font-bold">{getAccuracy()}% Accuracy</div>
            </div>
            <button className="bg-blue-600 text-white px-6 py-2 rounded" onClick={() => onComplete && onComplete()}>
                View Results
            </button>
        </div>
    );
  }

  const handleContinueToSession2 = () => {
     setShowSession2Prompt(false);
     setSessionIndex(1);
     setWords(SESSION_WORDS[1]);
     setCurrentWordIndex(0);
     setWordsCompleted(0);
  };

  if (showSession2Prompt) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-gray-50">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-lg w-full text-center">
          <h2 className="text-2xl font-bold mb-4">Session 2: New Words</h2>
          <p className="mb-6">Next, you'll practice two new words: <b>cab</b> and <b>bed</b>.</p>
          <div className="flex gap-4 justify-center">
            <button
              className="bg-blue-600 text-white px-6 py-3 rounded-lg font-semibold hover:bg-blue-700"
              onClick={() => {
                const nextSessionIndex = 1;
                setSessionIndex(nextSessionIndex);
                setWords(SESSION_WORDS[nextSessionIndex]); 
                setShowSession2Prompt(false);
                setWordsCompleted(0);
                setCurrentWordIndex(0);
                setTimeout(() => {
                    setTypedWord('');
                    setCurrentLetterIndex(0);
                }, 50);
              }}
            >
              Continue
            </button>
            <button
              className="bg-gray-300 text-gray-800 px-6 py-3 rounded-lg font-semibold hover:bg-gray-400"
              onClick={() => { dispatch({ type: 'UPDATE_BRAILLE_TRAINING_PHASE', payload: 'test' }); }}
            >
              Skip
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen p-6 font-sans ${contrastClass}`}>
      <audio ref={beepAudioRef} src="https://actions.google.com/sounds/v1/alarms/beep_short.ogg" preload="auto" />
      
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        
        <div className={`${cardClass} rounded-2xl p-6 flex flex-col items-center relative transition-all duration-300`}>
            <div className="absolute top-4 right-4">
                 <button onClick={() => voiceInstructor.current.speakWordInstruction(currentWord)} className="p-2 rounded-full hover:bg-gray-100 transition-colors">
                    <FiVolume2 size={24} className={highContrast ? 'text-yellow-400' : 'text-blue-600'}/>
                 </button>
            </div>
            
            <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500 mb-4">Current Word</h2>
            
            <div className="flex flex-wrap justify-center gap-2 mb-6">
                {currentWord.split('').map((char, idx) => {
                    let style = "text-gray-300";
                    let border = "border-transparent";
                    if (idx < currentLetterIndex) {
                        style = "text-green-500 font-bold";
                        border = "border-green-200 bg-green-50";
                    } else if (idx === currentLetterIndex) {
                        style = highContrast ? "text-yellow-400 font-black scale-110" : "text-blue-600 font-black scale-110";
                        border = highContrast ? "border-yellow-400 bg-gray-800" : "border-blue-200 bg-blue-50 shadow-md";
                    }
                    
                    return (
                        <div key={idx} className={`w-12 h-14 flex items-center justify-center text-3xl rounded-lg border-2 transition-all duration-200 ${border} ${style}`}>
                            {char.toUpperCase()}
                        </div>
                    );
                })}
            </div>

            <div className="flex flex-col items-center animate-fadeIn bg-gray-100/50 p-3 rounded-xl w-full">
                <span className="text-xs uppercase font-bold text-gray-400 mb-2">Target: Letter {currentLetterChar.toUpperCase()}</span>
                <BraillePatternDisplay pattern={currentPattern} />
                <div className="flex gap-1 mt-2">
                     {currentPattern.join(', ').split(',').map((k, i) => (
                        <span key={i} className="px-1.5 py-0.5 bg-gray-200 rounded text-[10px] font-mono font-bold text-black">{k.trim()}</span>
                     ))}
                </div>
            </div>
        </div>

        <div className={`${cardClass} rounded-2xl p-6 flex flex-col`}>
             <h3 className="text-lg font-bold mb-4">Session Progress</h3>
             <div className="flex items-center justify-center flex-1">
                 <div className="relative w-32 h-32">
                     <svg className="w-full h-full" viewBox="0 0 36 36">
                        <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke="#eee" strokeWidth="3" />
                        <path d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831" fill="none" stroke={highContrast ? "#FBBF24" : "#2563EB"} strokeWidth="3" strokeDasharray={`${(wordsCompleted / totalWords) * 100}, 100`} />
                     </svg>
                     <div className="absolute top-0 left-0 w-full h-full flex flex-col items-center justify-center">
                         <span className="text-3xl font-bold">{wordsCompleted}</span>
                         <span className="text-xs text-gray-400 uppercase">of {totalWords} Words</span>
                     </div>
                 </div>
             </div>
        </div>

        <div className={`${cardClass} rounded-2xl p-6`}>
             <div className="flex items-center gap-2 mb-6">
                <FiBarChart2 className="text-blue-500" />
                <h3 className="text-lg font-bold">Performance</h3>
             </div>
             
             <div className="space-y-6">
                 <div>
                    <div className="flex justify-between text-sm mb-1">
                        <span className="text-gray-500">Session Accuracy</span>
                        <span className="font-bold">{getAccuracy()}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                        <div className={`h-2 rounded-full transition-all duration-500 ${getAccuracy() > 80 ? 'bg-green-500' : 'bg-orange-400'}`} style={{ width: `${getAccuracy()}%` }}></div>
                    </div>
                 </div>

                 <div className="grid grid-cols-2 gap-4">
                     <div className="p-3 bg-gray-50 rounded-lg text-center">
                        <div className="text-2xl font-bold text-gray-800">{attemptsHistory.filter(a => !a.correct).length}</div>
                        <div className="text-xs text-gray-500 uppercase">Errors</div>
                     </div>
                     <div className="p-3 bg-gray-50 rounded-lg text-center">
                         <div className="text-2xl font-bold text-gray-800">{attemptsHistory.length}</div>
                         <div className="text-xs text-gray-500 uppercase">Keystrokes</div>
                     </div>
                 </div>
             </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
           <div className={`${cardClass} rounded-2xl p-6 h-64 flex flex-col`}>
               <h3 className="text-lg font-bold mb-4">Input Stream</h3>
               <div className="flex-1 overflow-y-auto pr-2 space-y-2 custom-scrollbar">
                   {attemptsHistory.length === 0 && <div className="text-center text-gray-400 py-8">Start typing...</div>}
                   {attemptsHistory.map((attempt, idx) => (
                       <div key={idx} className="flex items-center justify-between p-2 bg-gray-50 rounded text-sm">
                           <div className="flex items-center gap-2">
                               <span className={attempt.correct ? "text-green-500" : "text-red-500"}>{attempt.correct ? "✓" : "✗"}</span>
                               <span className="font-mono font-bold">{attempt.letter.toUpperCase()}</span>
                               <span className="text-xs text-gray-400">in "{attempt.word}"</span>
                           </div>
                           <span className="text-xs text-gray-400 font-mono">
                               {attempt.keys.join('+')}
                           </span>
                       </div>
                   ))}
               </div>
           </div>

           <div className={`${cardClass} rounded-2xl p-6 h-64 flex flex-col items-center justify-center`}>
               <h3 className="text-lg font-bold mb-2">Keyboard State</h3>
               <div className="flex gap-4">
                   <div className="flex gap-1">
                      {['f','d','s','a'].map(k => (
                          <div key={k} className={`w-10 h-10 rounded border flex items-center justify-center font-bold uppercase transition-all ${pressedKeys.has(k) ? 'bg-blue-600 text-white transform translate-y-1' : 'bg-gray-100 text-gray-400'}`}>
                              {k}
                          </div>
                      ))}
                   </div>
                   <div className="w-2"></div>
                   <div className="flex gap-1">
                      {['j','k','l',';'].map(k => (
                          <div key={k} className={`w-10 h-10 rounded border flex items-center justify-center font-bold uppercase transition-all ${pressedKeys.has(k) ? 'bg-blue-600 text-white transform translate-y-1' : 'bg-gray-100 text-gray-400'}`}>
                              {k === ';' ? ';' : k}
                          </div>
                      ))}
                   </div>
               </div>
               <p className="mt-4 text-xs text-gray-400">Press keys simultaneously for Braille dots</p>
           </div>
      </div>

      <div className={`${cardClass} rounded-2xl p-6`}>
         <div className="flex flex-col md:flex-row justify-between items-center gap-4">
             <div className="flex gap-3">
                 <button onClick={startNewWord} className="flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-700 rounded-lg hover:bg-amber-100 font-medium">
                    <FiSkipForward /> Next Word
                 </button>
                 <button onClick={() => setIsPaused(!isPaused)} className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${isPaused ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                    <FiPause /> {isPaused ? 'Resume' : 'Pause'}
                 </button>
             </div>

             <div className="flex items-center gap-4">
                 <div className="flex items-center gap-4 w-full md:w-auto">
                    <div className="relative">
                       <span className="absolute -top-2 left-2 bg-white px-1 text-xs font-bold text-gray-500">Mode</span>
                       <select 
                          onChange={handleModeChange}
                          className="border border-gray-300 rounded-lg py-2 px-4 pr-8 bg-white text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none w-48"
                       >
                          <option>Alphabet Learning</option>
                          <option>Word Practice</option>
                          <option>Sentence Mode</option>
                          <option>Timed Challenge</option>
                       </select>
                    </div>
                 </div>
                 <button onClick={() => setVoiceEnabled(!voiceEnabled)} className={`flex items-center gap-1 font-medium ${voiceEnabled ? 'text-green-600' : 'text-gray-400'}`}>
                     {voiceEnabled ? <FiMic /> : <FiMicOff />} Voice
                 </button>
                 <button onClick={() => setHighContrast(!highContrast)} className={`flex items-center gap-1 font-medium ${highContrast ? 'text-blue-600' : 'text-gray-400'}`}>
                     <FiMonitor /> Contrast
                 </button>
             </div>
         </div>
      </div>

      {showBeep && (
        <div className="mt-8 text-2xl text-blue-600 font-bold animate-pulse">Beep!</div>
      )}

      <input
        ref={brailleInputRef}
        type="text"
        className="opacity-0 absolute bottom-0 right-0 pointer-events-none"
        autoFocus
        onBlur={() => !isPaused && brailleInputRef.current?.focus()}
        onChange={() => {}} 
        value=""
      />

    </div>
  );
};

export default BrailleWordTraining;
