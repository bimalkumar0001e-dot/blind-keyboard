import React, { useState, useEffect, useRef } from 'react';
import { useDispatch } from 'react-redux';
import { updatePreTestInfo, updateBrailleTrainingPhase } from '../../redux/actions';
import { BRAILLE_ALPHABET, getBraillePattern, isCorrectPattern, BRAILLE_KEYS, BRAILLE_KEY_MAPPING, dotsToKeys } from '../../utils/brailleMapping';
import { VoiceInstructor } from '../../utils/voiceInstructor';
import BeatLoader from "react-spinners/BeatLoader";
import { FiVolume2, FiRepeat, FiSkipForward, FiPause, FiBarChart2, FiMic, FiMicOff } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';

const BrailleLetterTraining = ({ onComplete, title, studentId, sessionNumber = 1 }) => {
  const navigate = useNavigate();
  const ORBIT_READER_LETTER_MAPPING = {
    'a': 'a',
    'b': 'b',
    'c': 'c',
    'd': 'd',
    'e': 'e',
    'f': 'f',
  };

  const [currentPhase, setCurrentPhase] = useState('instruction');
  const [currentLetterIndex, setCurrentLetterIndex] = useState(0);
  const [pressedKeys, setPressedKeys] = useState(new Set());
  const [keydownEvents, setKeydownEvents] = useState(new Set());
  const [isWaitingForInput, setIsWaitingForInput] = useState(false);
  const [loadingState, setLoadingState] = useState(false);

  const [attemptsHistory, setAttemptsHistory] = useState([]);
  const [mode, setMode] = useState('Alphabet Learning');
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [highContrast, setHighContrast] = useState(false);
  const [isPaused, setIsPaused] = useState(false);

  // You might want new letters for session 2, but prompt said "letter training"
  // If session 2 implies different letters, we define them here.
  // Assuming same letters for now unless specified.
  // But to be consistent with pattern, let's allow it.
  
  const SESSION_LETTERS = [
      ['a', 'b', 'c', 'd', 'e', 'f'], // Session 1
      ['a', 'b', 'c', 'd', 'e', 'f']  // Session 2 (Example, assuming next set)
  ];
  
  // If session 2 requires different letters, swap this:
  // const letters = Object.keys(BRAILLE_ALPHABET).slice(0, 6);
  // to:
  const letters = SESSION_LETTERS[(sessionNumber - 1) % 2] || SESSION_LETTERS[0];
  
  const [letterStats, setLetterStats] = useState({});
  const [deviceUsageStats, setDeviceUsageStats] = useState({});
  const [startTime, setStartTime] = useState(null);
  const [sessionStartTime] = useState(Date.now());

  const voiceInstructor = useRef(new VoiceInstructor());
  const dispatch = useDispatch();
  const brailleInputRef = useRef(null);
  const beepAudioRef = useRef(null);
  const [showBeep, setShowBeep] = useState(false);
  const [audioInstructionReady, setAudioInstructionReady] = useState(false);

  useEffect(() => {
    const stats = {};
    const deviceStats = {};
    letters.forEach(letter => {
      stats[letter] = {
        attempts: 0,
        correctAttempts: 0,
        timeSpent: 0,
        errorPatterns: []
      };
      deviceStats[letter] = {
        standardKeyboard: 0,
        orbitReader: 0,
        attempts: []
      };
    });
    setLetterStats(stats);
    setDeviceUsageStats(deviceStats);

    startTraining();

    return () => {
      voiceInstructor.current.stop();
    };
  }, []);

  useEffect(() => {
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    if (currentPhase === 'training' && brailleInputRef.current) {
      brailleInputRef.current.focus();
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [currentPhase, currentLetterIndex, isWaitingForInput]);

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

  const startTraining = async () => {
    setLoadingState(true);
    await voiceInstructor.current.speak("Welcome to Braille keyboard training. We will start by learning individual letters.");
    setCurrentPhase('training');
    setLoadingState(false);
    await presentCurrentLetter();
  };

  const presentCurrentLetter = async () => {
    if (currentLetterIndex >= letters.length) {
      await completeTraining();
      return;
    }
    const letter = letters[currentLetterIndex];
    const pattern = getBraillePattern(letter);
    setIsWaitingForInput(false);
    setPressedKeys(new Set());
    setKeydownEvents(new Set());
    const instruction = `Letter ${letter.toUpperCase()}: Press keys ${pattern.join(', ')}`;
    if (voiceEnabled) {
      await voiceInstructor.current.speak(instruction);
      setAudioInstructionReady(false); // Reset before triggering
      setTimeout(() => setAudioInstructionReady(true), 0); // Always trigger beep after every letter
    } else {
      setAudioInstructionReady(false);
      setTimeout(() => setAudioInstructionReady(true), 0);
    }
  };

  const handleKeyDown = (event) => {
    if (currentPhase !== 'training' || !isWaitingForInput) return;
    if (currentLetterIndex >= letters.length) return; // Prevent input if finished

    let key = event.key;
    if (key === ':' || key === ';') key = ';';
    else key = key.toLowerCase();

    // Only allow Braille keys (disable direct letter input)
    if (BRAILLE_KEYS.includes(key)) {
      event.preventDefault();
      setPressedKeys(prev => {
        const newSet = new Set([...prev, key]);
        return newSet;
      });
      setKeydownEvents(prev => {
        const newSet = new Set([...prev, key]);
        return newSet;
      });
    }
  };

  const handleKeyUp = async (event) => {
    if (currentPhase !== 'training' || !isWaitingForInput) return;
    if (currentLetterIndex >= letters.length) return; // Prevent input if finished

    let key = event.key;
    if (key === ':' || key === ';') key = ';';
    else key = key.toLowerCase();

    // Only allow Braille keys (disable direct letter input)
    if (BRAILLE_KEYS.includes(key) || event.key === "Unidentified") {
      event.preventDefault();
      setTimeout(() => {
        setKeydownEvents(currentEvents => {
          if (currentEvents.size > 0) {
            validateWithKeydownEvents(currentEvents);
            return new Set();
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
  };

  const validateWithKeydownEvents = async (keydownEventsToValidate) => {
    if (!isWaitingForInput) return;

    if (currentLetterIndex >= letters.length) return;
    const letter = letters[currentLetterIndex];
    const timeTaken = Date.now() - startTime;

    const actualKeys = Array.from(keydownEventsToValidate);
    let isCorrect = false;
    let deviceUsed = '';

    const expectedOrbitKey = ORBIT_READER_LETTER_MAPPING[letter];
    const isOrbitReaderInput = actualKeys.length === 1 && actualKeys[0] === expectedOrbitKey;

    const isStandardInput = actualKeys.every(key => BRAILLE_KEYS.includes(key));
    const expectedPattern = getBraillePattern(letter);
    const isCorrectStandardPattern = isStandardInput && isCorrectPattern(actualKeys, letter);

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

    setLetterStats(prev => {
      const updated = { ...prev };
      updated[letter].attempts += 1;
      updated[letter].timeSpent += timeTaken;

      if (isCorrect) {
        updated[letter].correctAttempts += 1;
      } else {
        updated[letter].errorPatterns.push([...keydownEventsToValidate]);
      }

      return updated;
    });

    setAttemptsHistory(prev => [{
      correct: isCorrect,
      letter: letter,
      keys: actualKeys,
      timestamp: Date.now()
    }, ...prev.slice(0, 9)]);

    setDeviceUsageStats(prev => {
      const updated = { ...prev };
      updated[letter].attempts.push({
        device: deviceUsed,
        correct: isCorrect,
        keys: actualKeys,
        timestamp: Date.now()
      });

      if (isCorrect) {
        if (deviceUsed === 'standardKeyboard') {
          updated[letter].standardKeyboard += 1;
        } else if (deviceUsed === 'orbitReader') {
          updated[letter].orbitReader += 1;
        }
      }

      return updated;
    });

    if (isCorrect) {
      await voiceInstructor.current.speakSuccess(letter);
      setIsWaitingForInput(false); // Block input immediately upon success to prevent race conditions

      const nextIndex = currentLetterIndex + 1;
      setCurrentLetterIndex(nextIndex);

      setTimeout(async () => {
        if (nextIndex >= letters.length) {
          await completeTraining();
        } else {
          const nextLetter = letters[nextIndex];
          const nextPattern = getBraillePattern(nextLetter);

          setIsWaitingForInput(false);
          setPressedKeys(new Set());
          setKeydownEvents(new Set());

          const instruction = `Letter ${nextLetter.toUpperCase()}: Press keys ${nextPattern.join(', ')}`;
          if (voiceEnabled) {
            await voiceInstructor.current.speak(instruction);
          }

          setAudioInstructionReady(false);
          setTimeout(() => setAudioInstructionReady(true), 0);
          setStartTime(Date.now());
        }
      }, 1000);
    } else {
      const correctPattern = getBraillePattern(letter);
      let errorMessage = '';

      if (deviceUsed === 'orbitReader') {
        errorMessage = `Incorrect. For letter ${letter.toUpperCase()}, press the key combination for dots ${correctPattern.join(', ')} on your Orbit Reader.`;
      } else if (deviceUsed === 'standardKeyboard') {
        const expectedKeys = dotsToKeys(correctPattern);
        errorMessage = `Incorrect. For letter ${letter.toUpperCase()}, press keys ${expectedKeys.join(', ')} on the standard Braille keyboard.`;
      } else {
        errorMessage = `Incorrect. For letter ${letter.toUpperCase()}, use either Orbit Reader or standard Braille keyboard with pattern ${correctPattern.join(', ')}.`;
      }

      if (voiceEnabled) await voiceInstructor.current.speak(errorMessage);

      setTimeout(() => {
        setPressedKeys(new Set());
        setKeydownEvents(new Set());
        setIsWaitingForInput(true);
        setStartTime(Date.now());
      }, 2000);
    }
  };

  const completeTraining = async () => {
    setCurrentPhase('completed');
    setIsWaitingForInput(false);

    const totalTime = Math.round((Date.now() - sessionStartTime) / 1000);

    const totalAttempts = Object.values(letterStats).reduce((sum, stat) => sum + stat.attempts, 0);
    const totalCorrect = Object.values(letterStats).reduce((sum, stat) => sum + stat.correctAttempts, 0);
    const accuracy = Math.round((totalCorrect / totalAttempts) * 100);
    const totalErrors = totalAttempts - totalCorrect;
    const avgTimePerLetter = Object.values(letterStats).reduce((sum, stat) => sum + stat.averageTime, 0) / Object.keys(letterStats).length;

    if (voiceEnabled) await voiceInstructor.current.speak(`Training completed! You achieved ${accuracy}% accuracy in ${totalTime} seconds.`);

    const trainingData = {
      type: 'letter',
      completed: true,
      totalTime: totalTime * 1000,
      totalErrors,
      accuracy,
      avgTimePerLetter,
      letterStats,
      deviceUsageStats,
      studentId: studentId || 'current_student',
      timestamp: new Date().toISOString()
    };

    dispatch({
      type: 'UPDATE_BRAILLE_TRAINING',
      payload: {
        letterTraining: trainingData,
        currentPhase: 'word'
      }
    });

    if (onComplete) {
      onComplete({ totalTime, accuracy, detailedStats: generateDetailedStats() });
    }
  };

  const generateDetailedStats = () => {
    return Object.entries(letterStats).map(([letter, stats]) => {
      const accuracy = stats.attempts > 0 
        ? Math.round((stats.correctAttempts / stats.attempts) * 100) 
        : 0;
      const avgTime = stats.attempts > 0 
        ? Math.round(stats.timeSpent / stats.attempts) 
        : 0;
      return `${letter.toUpperCase()}: ${accuracy}% (${stats.correctAttempts}/${stats.attempts}) - ${avgTime}ms avg`;
    }).join(' | ');
  };

  const getAccuracy = () => {
    const totalCorr = Object.values(letterStats).reduce((sum, s) => sum + s.correctAttempts, 0);
    const totalAtt = Object.values(letterStats).reduce((sum, s) => sum + s.attempts, 0);
    return totalAtt ? Math.round((totalCorr / totalAtt) * 100) : 0;
  };

  const getAvgTime = () => {
    const totalTime = Object.values(letterStats).reduce((sum, s) => sum + s.timeSpent, 0);
    const totalAtt = Object.values(letterStats).reduce((sum, s) => sum + s.attempts, 0);
    return totalAtt ? Math.round(totalTime / totalAtt) : 0;
  };

  const currentStreak = React.useMemo(() => {
    let s = 0;
    for (let i = 0; i < attemptsHistory.length; i++) {
      if (attemptsHistory[i].correct) s++;
      else break;
    }
    return s;
  }, [attemptsHistory]);

  const bestStreak = React.useMemo(() => {
    return Math.max(0, currentStreak); 
  }, [currentStreak]);

  const focusLetters = React.useMemo(() => {
    return Object.entries(letterStats)
      .sort(([, a], [, b]) => {
        const rateA = a.attempts ? (a.attempts - a.correctAttempts) / a.attempts : 0;
        const rateB = b.attempts ? (b.attempts - b.correctAttempts) / b.attempts : 0;
        return rateB - rateA;
      })
      .slice(0, 3)
      .filter(([, s]) => s.attempts > 0 && s.correctAttempts < s.attempts)
      .map(([l]) => l);
  }, [letterStats]);

  const BrailleDot = ({ filled }) => (
    <div className={`w-4 h-4 rounded-full border-2 mx-1 my-0.5 ${filled ? 'bg-blue-600 border-blue-700' : 'bg-white border-gray-300'}`}/>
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

  const skipLetter = async () => {
    if (currentLetterIndex < letters.length - 1) {
       const nextIndex = currentLetterIndex + 1;
       setCurrentLetterIndex(nextIndex);

       setIsWaitingForInput(false);
       setPressedKeys(new Set());
       setKeydownEvents(new Set());
       
       const nextLetter = letters[nextIndex];
       const nextPattern = getBraillePattern(nextLetter);
       const instruction = `Skipped. Letter ${nextLetter.toUpperCase()}: Press keys ${nextPattern.join(', ')}`;
       if(voiceEnabled) await voiceInstructor.current.speak(instruction);
       
       setAudioInstructionReady(false);
       setTimeout(() => setAudioInstructionReady(true), 0);
       setStartTime(Date.now());
    }
  };

  const repeatLetter = async () => {
    if (currentLetterIndex >= letters.length) return;
    setIsWaitingForInput(false);
    const letter = letters[currentLetterIndex];
    const pattern = getBraillePattern(letter);
    const instruction = `Letter ${letter.toUpperCase()}: Press keys ${pattern.join(', ')}`;
    if(voiceEnabled) await voiceInstructor.current.speak(instruction);

    setAudioInstructionReady(false);
    setTimeout(() => setAudioInstructionReady(true), 0);
  };

  // Mode navigation handler
  const handleModeChange = (e) => {
    const value = e.target.value;
    if (value === 'Letter Training') {
      dispatch(updateBrailleTrainingPhase('letter'));
    } else if (value === 'Word Training') {
      dispatch(updateBrailleTrainingPhase('word'));
    } else if (value === 'Test') {
      dispatch(updateBrailleTrainingPhase('test'));
    }
  };

  if (loadingState) {
    return (
      <div className="flex justify-center items-center h-64">
        <BeatLoader color="#2563EB" />
      </div>
    );
  }

  if (currentPhase === 'completed') {
    return (
      <div className="text-center p-8 bg-white rounded-xl shadow-lg max-w-2xl mx-auto mt-10">
        <h2 className="text-3xl font-bold text-green-600 mb-6">Training Complete!</h2>
        <div className="grid grid-cols-2 gap-4 text-left mb-6">
          <div className="p-4 bg-gray-50 rounded-lg">
            <div className="text-sm text-gray-500">Accuracy</div>
            <div className="text-2xl font-bold">{getAccuracy()}%</div>
          </div>
          <div className="p-4 bg-gray-50 rounded-lg">
             <div className="text-sm text-gray-500">Avg Response Time</div>
             <div className="text-2xl font-bold">{getAvgTime()}ms</div>
          </div>
        </div>
        <p className="mb-6 text-gray-700">Detailed stats have been logged.</p>
        <button 
          onClick={onComplete}
          className="bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 font-semibold"
        >
          Continue
        </button>
      </div>
    );
  }

  // Guard clause to prevent crash during transition after last letter
  if (currentLetterIndex >= letters.length) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="text-center">
          <BeatLoader color="#2563EB" />
          <p className="mt-4 text-gray-500">Completing training...</p>
        </div>
      </div>
    );
  }

  const currentLetter = letters[currentLetterIndex];
  const currentPattern = getBraillePattern(currentLetter);
  const contrastClass = highContrast ? 'bg-black text-yellow-200' : 'bg-gray-50 text-gray-900';
  const cardClass = highContrast ? 'bg-gray-900 border-gray-700' : 'bg-white shadow-lg';

  return (
    <div className={`min-h-screen p-6 font-sans ${contrastClass}`} aria-label="Braille Learning Dashboard">
      <audio ref={beepAudioRef} src="https://actions.google.com/sounds/v1/alarms/beep_short.ogg" preload="auto" />
       
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
        
        <div className={`${cardClass} rounded-2xl p-6 flex flex-col items-center relative transition-all duration-300`} aria-label="Current Letter">
           <div className="absolute top-4 right-4">
              <button 
                onClick={repeatLetter}
                className="p-2 rounded-full hover:bg-gray-100 transition-colors"
                aria-label="Speak Letter"
              >
                  <FiVolume2 size={24} className={highContrast ? 'text-yellow-400' : 'text-blue-600'}/>
              </button>
           </div>
           
           <h2 className="text-sm font-bold uppercase tracking-wider text-gray-500 mb-2">Current Letter</h2>
           <div className="flex items-center justify-center mb-4">
              <span className={`text-8xl font-black ${highContrast ? 'text-yellow-400' : 'text-blue-600'}`}>
                {currentLetter.toUpperCase()}
              </span>
           </div>
           
           <div className="mb-4 transform scale-150">
             <BraillePatternDisplay pattern={currentPattern} />
           </div>

           <div className="text-center mt-2">
             <p className={`text-sm font-semibold mb-1 ${highContrast ? 'text-gray-300' : 'text-gray-600'}`}>
               Required Keys
             </p>
             <div className="flex gap-2 justify-center">
                 {currentPattern.join(', ').split(',').map((k, i) => (
                    <span key={i} className="px-2 py-1 bg-gray-200 rounded text-xs font-mono font-bold text-black">{k.trim()}</span>
                 ))}
             </div>
           </div>

           <div className={`mt-6 text-base font-semibold animate-pulse ${isWaitingForInput ? 'opacity-100' : 'opacity-50'}`}>
             {isWaitingForInput ? "Listening for input..." : "Processing..."}
           </div>

           {showBeep && (
             <div className="mt-8 text-2xl text-blue-600 font-bold animate-pulse">Beep!</div>
           )}
        </div>

        <div className={`${cardClass} rounded-2xl p-6 flex flex-col items-center`} aria-label="Mastery Path">
           <h3 className="text-lg font-bold mb-4 w-full text-left">Alphabet Mastery</h3>
           <div className="flex flex-wrap gap-2 justify-center w-full mb-4">
              {letters.map((l, i) => {
                 let statusClass = "bg-gray-100 text-gray-400";
                 if (i < currentLetterIndex) statusClass = "bg-green-100 text-green-700 ring-1 ring-green-200";
                 else if (i === currentLetterIndex) statusClass = "bg-blue-600 text-white shadow-lg scale-110 ring-2 ring-blue-300";
                 
                 return (
                   <div key={l} className={`w-10 h-10 flex items-center justify-center rounded-lg font-bold text-sm transition-all duration-300 ${statusClass}`}>
                     {l.toUpperCase()}
                   </div>
                 );
              })}
           </div>
           <div className="w-full mt-auto">
             <div className="flex justify-between text-xs text-gray-500 mb-1">
               <span>Progress</span>
               <span>{Math.round(((currentLetterIndex) / letters.length) * 100)}%</span>
             </div>
             <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
               <div 
                 className="bg-blue-600 h-2 rounded-full transition-all duration-500 ease-out"
                 style={{ width: `${((currentLetterIndex) / letters.length) * 100}%` }}
               />
             </div>
           </div>
        </div>

        <div className={`${cardClass} rounded-2xl p-6`} aria-label="Overall Progress">
           <div className="flex items-center gap-2 mb-6">
             <FiBarChart2 className="text-blue-500" />
             <h3 className="text-lg font-bold">Session Analytics</h3>
           </div>
           
           <div className="grid grid-cols-3 gap-2 text-center mb-6">
              <div className="flex flex-col">
                 <span className="text-2xl font-bold">{getAccuracy()}%</span>
                 <span className="text-xs text-gray-500 uppercase">Accuracy</span>
              </div>
              <div className="flex flex-col border-l border-r border-gray-100">
                 <span className="text-2xl font-bold">{getAvgTime()}s</span>
                 <span className="text-xs text-gray-500 uppercase">Avg Time</span>
              </div>
              <div className="flex flex-col">
                 <span className="text-2xl font-bold">{Object.values(letterStats).reduce((sum, s) => sum + s.attempts, 0)}</span>
                 <span className="text-xs text-gray-500 uppercase">Attempts</span>
              </div>
           </div>

           <div>
              <div className="flex justify-between text-xs mb-1 font-semibold">
                <span>Accuracy Trend</span>
                <span className={getAccuracy() >= 80 ? 'text-green-500' : 'text-orange-500'}>
                   {getAccuracy() >= 80 ? 'Excellent' : 'Keep practicing'}
                </span>
              </div>
              <div className="w-full bg-gray-200 rounded-full h-2.5">
                 <div 
                    className={`h-2.5 rounded-full transition-all duration-500 ${getAccuracy() >= 80 ? 'bg-green-500' : 'bg-orange-400'}`} 
                    style={{ width: `${getAccuracy()}%` }}
                 ></div>
              </div>
           </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
         
         <div className={`${cardClass} rounded-2xl p-6 h-64 flex flex-col`} aria-label="Attempt History">
            <h3 className="text-lg font-bold mb-4">Recent Attempts</h3>
            <div className="flex-1 overflow-y-auto pr-2 space-y-2 custom-scrollbar">
               {attemptsHistory.length === 0 && (
                 <div className="text-center text-gray-400 py-8 italic">No attempts yet. Start typing!</div>
               )}
               {attemptsHistory.map((attempt, idx) => (
                 <div key={idx} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 transition-colors">
                    <div className="flex items-center gap-3">
                       <div className={`w-8 h-8 rounded-full flex items-center justify-center ${attempt.correct ? 'bg-green-100 text-green-600' : 'bg-red-100 text-red-600'}`}>
                          {attempt.correct ? '✓' : '✗'}
                       </div>
                       <div className="flex flex-col">
                          <span className="font-bold text-gray-800">Letter {attempt.letter.toUpperCase()}</span>
                          <span className="text-xs text-gray-500">Keys: [{attempt.keys.join(', ')}]</span>
                       </div>
                    </div>
                    <span className="text-xs text-gray-400 font-mono">
                      {new Date(attempt.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute:'2-digit', second:'2-digit' })}
                    </span>
                 </div>
               ))}
            </div>
            <div className="mt-4 pt-4 border-t border-gray-100 flex justify-between text-xs text-gray-500">
               <span>Current Streak: <b className="text-blue-600">{currentStreak} 🔥</b></span>
               <span>Best Streak: <b>{bestStreak}</b></span>
            </div>
         </div>

         <div className={`${cardClass} rounded-2xl p-6 h-64 flex flex-col`} aria-label="Focus Areas">
            <h3 className="text-lg font-bold mb-4">Focus Areas</h3>
            {focusLetters.length === 0 ? (
               <div className="flex-1 flex flex-col items-center justify-center text-gray-400 text-center">
                  <div className="text-4xl mb-2">🎉</div>
                  <p>No weak spots detected yet.<br/>You're doing great!</p>
               </div>
            ) : (
               <div className="flex-1">
                  <p className="text-sm text-gray-600 mb-4">Focus on these letters to improve overall accuracy:</p>
                  <div className="flex flex-wrap gap-3">
                     {focusLetters.map(l => (
                        <div key={l} className="flex items-center gap-3 p-3 bg-red-50 border border-red-100 rounded-lg w-full">
                           <span className="text-2xl font-bold text-red-600 w-8 text-center">{l.toUpperCase()}</span>
                           <div className="flex-1">
                              <div className="text-xs text-red-800 font-semibold uppercase">Needs Practice</div>
                              <div className="text-xs text-red-500">Accuracy: {Math.round((letterStats[l].correctAttempts / letterStats[l].attempts) * 100)}%</div>
                           </div>
                           <button onClick={() => { /* Jump to this letter logic if implemented */ }} className="text-xs bg-white border border-red-200 text-red-600 px-2 py-1 rounded hover:bg-red-50">
                             Practice
                           </button>
                        </div>
                     ))}
                  </div>
               </div>
            )}
         </div>

      </div>

      <div className={`${cardClass} rounded-2xl p-6`} aria-label="Session Controls">
         <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            
            <div className="flex items-center gap-4 w-full md:w-auto">
               <div className="relative">
                  <span className="absolute -top-2 left-2 bg-white px-1 text-xs font-bold text-gray-500">Mode</span>
                  <select 
                     value={mode} 
                     onChange={handleModeChange}
                     className="border border-gray-300 rounded-lg py-2 px-4 pr-8 bg-white text-sm font-semibold focus:ring-2 focus:ring-blue-500 outline-none w-48"
                  >
                     <option>Letter Training</option>
                     <option>Word Training</option>
                     <option>Test</option>
                     
                  </select>
               </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3 w-full md:w-auto">
               <button onClick={repeatLetter} className="flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 font-medium transition-colors">
                  <FiRepeat /> Repeat
               </button>
               <button onClick={skipLetter} className="flex items-center gap-2 px-4 py-2 bg-amber-50 text-amber-700 rounded-lg hover:bg-amber-100 font-medium transition-colors">
                  <FiSkipForward /> Skip
               </button>
               <button onClick={() => setIsPaused(!isPaused)} className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${isPaused ? 'bg-yellow-100 text-yellow-800' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}>
                  <FiPause /> {isPaused ? 'Resume' : 'Pause'}
               </button>
            </div>

            <div className="flex items-center gap-4 text-sm font-medium text-gray-600">
               <div className="flex items-center gap-2 bg-gray-100 px-3 py-1.5 rounded-full">
                  <span className="text-xs uppercase font-bold">Voice:</span>
                  <button onClick={() => setVoiceEnabled(!voiceEnabled)} className={`flex items-center gap-1 ${voiceEnabled ? 'text-green-600' : 'text-red-500'}`}>
                     {voiceEnabled ? <FiMic /> : <FiMicOff />} {voiceEnabled ? 'Active' : 'Muted'}
                  </button>
               </div>

               <div className="flex items-center gap-2">
                  <span className="text-xs uppercase font-bold hidden md:inline">High Contrast:</span>
                  <button 
                    onClick={() => setHighContrast(!highContrast)} 
                    className={`w-10 h-6 flex items-center rounded-full p-1 transition-colors duration-300 ${highContrast ? 'bg-black' : 'bg-gray-300'}`}
                  >
                    <div className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-300 ${highContrast ? 'translate-x-4' : ''}`}></div>
                  </button>
               </div>

            </div>

         </div>
      </div>
      
      <input
        ref={brailleInputRef}
        type="text"
        className="opacity-0 absolute"
        autoFocus
        tabIndex={0}
        onBlur={() => !isPaused && brailleInputRef.current?.focus()}
        onChange={() => {}} 
        value=""
      />

    </div>
  );
};

export default BrailleLetterTraining;
