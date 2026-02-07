import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { isCorrectPattern } from '../../utils/brailleMapping';
import { FiPause, FiMonitor, FiClock } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';

const BrailleFinalTest = ({ onComplete, studentId, sessionNumber = 1 }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  // Orbit Reader 40 specific key mapping
  const ORBIT_READER_LETTER_MAPPING = {
    'a': 'a', 'b': 'b', 'c': 'c', 'd': 'd', 'e': 'e', 'f': 'f',
    'g': 'g', 'h': 'h', 'i': 'i', 'j': 'j', 'k': 'k', 'l': 'l',
    'm': 'm', 'n': 'n', 'o': 'o', 'p': 'p', 'q': 'q', 'r': 'r',
    's': 's', 't': 't', 'u': 'u', 'v': 'v', 'w': 'w', 'x': 'x',
    'y': 'y', 'z': 'z'
  };

  const TEST_DURATION_MS = 20 * 60 * 1000; // 20 minutes
  
  // Test sessions word sets
  const TEST_SESSION_WORDS = [
    [
      { type: 'word', value: 'dab' },
      { type: 'word', value: 'ace' }
    ], // Session 1
    [
      { type: 'word', value: 'fed' },
      { type: 'word', value: 'fad' }
    ]  // Session 2
  ];

  // Test state
  const [testSessionIndex, setTestSessionIndex] = useState(sessionNumber - 1);
  const [itemsQueue, setItemsQueue] = useState([]);
  const [currentItem, setCurrentItem] = useState(null);
  const [currentSubIndex, setCurrentSubIndex] = useState(0); // Index within a word
  const [timeLeft, setTimeLeft] = useState(TEST_DURATION_MS);
  const [isActive, setIsActive] = useState(false);
  const [showTestSession2Prompt, setShowTestSession2Prompt] = useState(false);
  
  // Input state
  const [pressedKeys, setPressedKeys] = useState(new Set());
  const [keydownEvents, setKeydownEvents] = useState(new Set());
  const [isWaitingForInput, setIsWaitingForInput] = useState(true);
  
  // Stats
  const [results, setResults] = useState([]);
  const [startTime, setStartTime] = useState(null);
  const [itemStartTime, setItemStartTime] = useState(null); // Used for stats tracking if needed

  // UI state
  const [highContrast, setHighContrast] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [introMode, setIntroMode] = useState(true);
  const [showBeep, setShowBeep] = useState(false); // New state for beep
  const [audioInstructionReady, setAudioInstructionReady] = useState(false); // To control when beep plays
  const brailleInputRef = useRef(null);
  const beepAudioRef = useRef(null);
  const instructionAudioRef = useRef(null);
  const [currentInstruction, setCurrentInstruction] = useState('');
  const [mode, setMode] = useState('Alphabet Learning');

  // Helper: Generate instruction text for current character
  const getInstructionText = (char) => {
    return `Press letter ${char.toUpperCase()}`;
  };

  // Initialize Test
  useEffect(() => {
    // Shuffle items from current session
    const currentSessionItems = TEST_SESSION_WORDS[testSessionIndex];
    const shuffled = [...currentSessionItems].sort(() => Math.random() - 0.5);
    setItemsQueue(shuffled);
  }, [testSessionIndex]);

  useEffect(() => {
     // Whenever sessionNumber changes, update the internal index and reset queue
     const idx = (sessionNumber - 1) >= 0 ? (sessionNumber - 1) : 0;
     setTestSessionIndex(idx);
     // Queue initialization logic will be handled by existing useEffects that depend on testSessionIndex or initial load
     // But we need to make sure itemsQueue is populated based on this new index.
     // In original code (not fully visible), there's likely an effect setting itemsQueue.
     // Let's assume standard behavior or force it.
     const words = TEST_SESSION_WORDS[idx] || TEST_SESSION_WORDS[0];
     // We might need to manually set itemsQueue here if the component doesn't auto-react to testSessionIndex change for initial load.
     setItemsQueue([...words]);
  }, [sessionNumber]);

  // Timer
  useEffect(() => {
    let interval = null;
    if (isActive && !isPaused && timeLeft > 0) {
      interval = setInterval(() => {
        setTimeLeft(time => {
            if (time <= 1000) {
                completeTest();
                return 0;
            }
            return time - 1000;
        });
      }, 1000);
    } else if (timeLeft === 0) {
      completeTest();
    }
    return () => clearInterval(interval);
  }, [isActive, isPaused, timeLeft]);

  // Focus management
  useEffect(() => {
    if (!introMode && !isPaused && brailleInputRef.current) {
        brailleInputRef.current.focus();
    }
  }, [introMode, isPaused, currentItem]);

  // Play audio instruction and then beep
  useEffect(() => {
    if (!introMode && isActive && currentItem) {
      const char = currentItem.value[currentSubIndex];
      const instruction = getInstructionText(char);
      setCurrentInstruction(instruction);
      setAudioInstructionReady(false);
      // Use browser TTS for instruction
      if (window.speechSynthesis) {
        const utter = new window.SpeechSynthesisUtterance(instruction);
        utter.onend = () => {
          setAudioInstructionReady(true);
        };
        window.speechSynthesis.cancel(); // Stop any previous
        window.speechSynthesis.speak(utter);
      } else {
        // If TTS not available, skip to beep
        setAudioInstructionReady(true);
      }
      setIsWaitingForInput(false); // Block input during instruction/beep
    }
    // eslint-disable-next-line
  }, [currentItem, currentSubIndex]);

  // Play beep after instruction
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
      }, 600);
    }
  }, [audioInstructionReady]);

  const startTest = () => {
    setIntroMode(false);
    setIsActive(true);
    setStartTime(Date.now());
    // Use current queue if populated, else shuffle
    if (itemsQueue.length > 0) {
      nextItem(itemsQueue);
    } else {
        const currentSessionItems = TEST_SESSION_WORDS[testSessionIndex];
        const shuffled = [...currentSessionItems].sort(() => Math.random() - 0.5);
        setItemsQueue(shuffled);
        nextItem(shuffled);
    }
  };

  const nextItem = (queue) => {
    if (queue.length === 0) {
        if (testSessionIndex === 0) {
            completeTest();
        } else {
            completeTest();
        }
        return;
    }
    const next = queue[0];
    const remaining = queue.slice(1);
    
    setItemsQueue(remaining);
    setCurrentItem(next);
    setCurrentSubIndex(0);
    setItemStartTime(Date.now());
    setIsWaitingForInput(false);
    setPressedKeys(new Set());
    setKeydownEvents(new Set());
  };

  const completeTest = () => {
    setIsActive(false);
    const totalTime = Date.now() - startTime;
    const correctCount = results.filter(r => r.correct).length;
    const accuracy = results.length > 0 ? (correctCount / results.length) * 100 : 0;

    const testData = {
        type: 'test',
        completed: true,
        totalTime,
        accuracy,
        results, // <-- this is the full original data
        studentId,
        timestamp: new Date().toISOString(),
        // Add extra: rawResults for Results page
        rawResults: results
    };

    dispatch({
        type: 'UPDATE_BRAILLE_TRAINING',
        payload: {
          finalTest: testData,
          currentPhase: 'complete' 
        }
    });

    if (onComplete) {
      onComplete(testData);
    }
  };

  const handleInputValidation = useCallback((keydownEventsToValidate) => {
    if (!currentItem) return;

    const targetString = currentItem.value;
    const targetChar = targetString[currentSubIndex];
    const actualKeys = Array.from(keydownEventsToValidate);

    let isCorrect = false;
    
    // Check Orbit Reader
    const expectedOrbitKey = ORBIT_READER_LETTER_MAPPING[targetChar.toLowerCase()];
    if (actualKeys.length === 1 && actualKeys[0] === expectedOrbitKey) {
        isCorrect = false; // Disable direct input
    } else {
        // Check Standard Keyboard (Braille Keys)
        const brailleKeys = ['f', 'd', 's', 'a', 'j', 'k', 'l', ';'];
        const isStandardInput = actualKeys.every(key => brailleKeys.includes(key));
        if (isStandardInput && isCorrectPattern(actualKeys, targetChar)) {
            isCorrect = true;
        }
    }

    // Record Result
    const attemptResult = {
        targetChar,
        targetItem: currentItem.value,
        type: currentItem.type,
        enteredKeys: actualKeys,
        correct: isCorrect,
        timestamp: Date.now()
    };

    setResults(prev => [...prev, attemptResult]);

    if (isCorrect) {
        // Move to next char or next item
        if (currentSubIndex < targetString.length - 1) {
            setCurrentSubIndex(prev => prev + 1);
            setPressedKeys(new Set());
            setKeydownEvents(new Set());
            setIsWaitingForInput(false);
        } else {
            // Item completed
            setTimeout(() => {
                nextItem(itemsQueue);
            }, 500);
        }
    } else {
        // Incorrect: Clear input to retry
        setTimeout(() => {
            setPressedKeys(new Set());
            setKeydownEvents(new Set());
            setIsWaitingForInput(true);
        }, 500);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentItem, currentSubIndex, itemsQueue]);

  const handleKeyDown = useCallback((event) => {
    if (introMode || isPaused || !isActive || !isWaitingForInput) return;

    let key = event.key;
    // Normalize key to handle CapsLock/Shift and mappped chars
    if (key === ':' || key === ';') key = ';';
    else key = key.toLowerCase();

    const brailleKeys = ['f', 'd', 's', 'a', 'j', 'k', 'l', ';'];
    
    // STRICT MODE: Only allow Braille keys
    if (brailleKeys.includes(key)) {
      event.preventDefault();
      setPressedKeys(prev => new Set([...prev, key]));
      setKeydownEvents(prev => new Set([...prev, key]));
    }
  }, [introMode, isPaused, isActive, isWaitingForInput]);

  const handleKeyUp = useCallback((event) => {
    if (introMode || isPaused || !isActive || !isWaitingForInput) return;

    let key = event.key;
    if (key === ':' || key === ';') key = ';';
    else key = key.toLowerCase();

    const brailleKeys = ['f', 'd', 's', 'a', 'j', 'k', 'l', ';'];
    
    // STRICT MODE: Only allow Braille keys (plus Unidentified for robustness)
    if (brailleKeys.includes(key) || event.key === "Unidentified") {
      event.preventDefault();
      setTimeout(() => {
        setKeydownEvents(currentEvents => {
          if (currentEvents.size > 0) {
            setIsWaitingForInput(false);
            handleInputValidation(currentEvents);
            return new Set(); // Clear events
          }
          return currentEvents;
        });
      }, 150);
    }
    
    setPressedKeys(prev => {
        const newSet = new Set([...prev]);
        newSet.delete(key);
        return newSet;
    });
  }, [introMode, isPaused, isActive, isWaitingForInput, handleInputValidation]);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [handleKeyDown, handleKeyUp]);

  // Mode navigation handler
  const handleModeChange = (e) => {
    const value = e.target.value;
    setMode(value);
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

  // Rendering
  const formatTime = (ms) => {
      const seconds = Math.floor((ms / 1000) % 60);
      const minutes = Math.floor((ms / (1000 * 60)) % 60);
      return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  const contrastClass = highContrast ? 'bg-black text-yellow-200' : 'bg-gray-50 text-gray-900';
  const cardClass = highContrast ? 'bg-gray-900 border-gray-700' : 'bg-white shadow-lg';

  if (introMode) {
      return (
          <div className={`min-h-screen flex items-center justify-center p-6 ${contrastClass}`}>
              <div className={`${cardClass} max-w-2xl w-full rounded-2xl p-8 text-center`}>
                  <h1 className="text-3xl font-bold mb-6">Final Test Mode</h1>
                  <p className="text-lg mb-8">
                      You will be tested on words.
                      <br/>
                      <br/>
                      <strong>Conditions:</strong>
                      <br/>
                      • 20 Minute Time Limit
                      <br/>
                      • Audio Instructions Enabled
                  </p>
                  <button 
                    onClick={startTest}
                    className="bg-red-600 text-white px-8 py-4 rounded-xl text-xl font-bold hover:bg-red-700 transition-colors"
                  >
                      Start Test
                  </button>
              </div>
          </div>
      );
  }

  return (
    <div className={`min-h-screen p-6 font-sans ${contrastClass}`}>
        
        {/* Beep audio */}
        <audio ref={beepAudioRef} src="https://actions.google.com/sounds/v1/alarms/beep_short.ogg" preload="auto" />

        {/* Header: Timer & Controls */}
        <div className="flex justify-between items-center mb-8">
            <div className={`flex items-center gap-4 px-6 py-3 rounded-xl ${highContrast ? 'bg-gray-800' : 'bg-white shadow'}`}>
                <FiClock className="text-red-500" size={24} />
                <span className="text-2xl font-mono font-bold">{formatTime(timeLeft)}</span>
            </div>

            <div className="flex gap-4">
                 <button onClick={() => setIsPaused(!isPaused)} className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${isPaused ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-200 text-gray-700 hover:bg-gray-300'}`}>
                    <FiPause /> {isPaused ? 'Resume' : 'Pause'}
                 </button>
                 <button onClick={() => setHighContrast(!highContrast)} className={`flex items-center gap-1 font-medium ${highContrast ? 'text-blue-400' : 'text-gray-600'}`}>
                     <FiMonitor /> Contrast
                 </button>
            </div>
        </div>

        {/* Mode Dropdown */}
        <div className="flex items-center gap-4 w-full md:w-auto">
           <div className="relative">
              <span className="absolute -top-2 left-2 bg-white px-1 text-xs font-bold text-gray-500">Mode</span>
              <select 
                 value={mode} 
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

        {/* Main Content Area */}
        <div className="max-w-4xl mx-auto grid grid-cols-1 gap-8">
            
            {/* Display Area */}
            <div className={`${cardClass} rounded-2xl p-12 flex flex-col items-center justify-center min-h-[300px]`}>
                 <span className="text-sm font-bold uppercase tracking-wider text-gray-500 mb-6">
                    {currentItem?.type === 'word' ? 'Word' : 'Letter'}
                 </span>

                 <div className="flex flex-wrap justify-center gap-4">
                    {currentItem && currentItem.value.split('').map((char, idx) => {
                        let style = "text-gray-300";
                        let border = "border-transparent";
                        
                        if (idx < currentSubIndex) {
                            style = "text-green-500 font-bold"; 
                            border = "border-green-200 bg-green-50";
                        } else if (idx === currentSubIndex) {
                            style = highContrast ? "text-yellow-400 font-black scale-110" : "text-blue-600 font-black scale-110";
                            border = highContrast ? "border-yellow-400 bg-gray-800" : "border-blue-200 bg-blue-50 shadow-md";
                        }

                        return (
                            <div key={idx} className={`w-20 h-24 flex items-center justify-center text-6xl rounded-xl border-2 transition-all duration-200 ${border} ${style}`}>
                                {char.toUpperCase()}
                            </div>
                        );
                    })}
                 </div>
                 
                 {/* Audio instruction text for accessibility */}
                 <div className="mt-4 text-lg text-blue-700 font-semibold">{currentInstruction}</div>
                 
                 {showBeep && (
                    <div className="mt-8 text-2xl text-blue-600 font-bold animate-pulse">Beep!</div>
                 )}

                 <div className="mt-8 text-gray-400 text-sm">
                     Type the Braille pattern for the highlighted character.
                 </div>
            </div>

            {/* Input Visualizer */}
            <div className={`${cardClass} rounded-2xl p-6 flex items-center justify-center gap-8`}>
                   <div className="flex gap-1">
                      {['f','d','s','a'].map(k => (
                          <div key={k} className={`w-12 h-12 rounded-lg border-2 flex items-center justify-center font-bold text-xl uppercase transition-all ${pressedKeys.has(k) ? 'bg-blue-600 text-white border-blue-700 transform translate-y-1' : 'bg-gray-100 text-gray-400 border-gray-200'}`}>
                              {k}
                          </div>
                      ))}
                   </div>
                   <div className="w-4"></div>
                   <div className="flex gap-1">
                      {['j','k','l',';'].map(k => (
                          <div key={k} className={`w-12 h-12 rounded-lg border-2 flex items-center justify-center font-bold text-xl uppercase transition-all ${pressedKeys.has(k) ? 'bg-blue-600 text-white border-blue-700 transform translate-y-1' : 'bg-gray-100 text-gray-400 border-gray-200'}`}>
                              {k === ';' ? ';' : k}
                          </div>
                      ))}
                   </div>
            </div>

            {/* Progress Bar */}
            <div className="w-full bg-gray-200 rounded-full h-2.5 dark:bg-gray-700 mt-4">
                <div className="bg-blue-600 h-2.5 rounded-full" style={{ width: `${((TEST_SESSION_WORDS[testSessionIndex].length - itemsQueue.length) / TEST_SESSION_WORDS[testSessionIndex].length) * 100}%` }}></div>
            </div>

        </div>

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

export default BrailleFinalTest;
