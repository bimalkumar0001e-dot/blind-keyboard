import React, { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import DemoTest from './DemoTest'
import BrailleLetterTraining from './BrailleLetterTraining';
import BrailleWordTraining from './BrailleWordTraining';
import BrailleFinalTest from './BrailleFinalTest';
import BrailleLecture from './BrailleLecture'; 
import DemoLecture from './DemoLecture';
import Navbar from "../Navbar/Navbar";
import { updateBrailleTrainingPhase, resetBrailleTraining } from '../../redux/actions';

export default function Test() {
    const [isRecording, setIsRecording] = useState(false);
    const [showTraining, setShowTraining] = useState(false);
    const [mediaRecorder, setMediaRecorder] = useState(null);
    const videoRef = useRef(null);
    const recordedChunks = useRef([]);
    const dragItem = useRef(null);
    const dragItemPosition = useRef({ x: 0, y: 0 });
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const location = useLocation(); // Add useLocation hook
    
    // Get Braille training state from Redux
    const brailleTraining = useSelector(state => state.brailleTraining || {});
    const currentPhase = brailleTraining.currentPhase || 'letter';
    const studentName = useSelector(state => state.studentInfo ? state.studentInfo.name : 'Unknown Student');

    useEffect(() => {
        // Check if we navigated here with a session flag (e.g., for Session 2)
        if (location.state?.session) {
             // Store session number in Redux or pass differently? 
             // Ideally BrailleWordTraining and others should check Redux.
             // Let's dispatch a custom action or assume reset works.
             // For now, let's just ensure we start fresh.
             if(location.state.session === 2 && !showTraining) {
                 // Trigger start immediately if coming from "Continue to Session 2"
                 // Note: We might need to handle the session 2 flag logic inside the components
                 // We can update the redux state to include session number if needed
                 dispatch({ type: 'SET_SESSION_NUMBER', payload: 2 });
                 startBrailleTraining();
             }
        }
    }, [location.state]);

    useEffect(() => {
        const handleDragStart = (e) => {
            dragItemPosition.current = {
                x: dragItem.current.offsetLeft - e.clientX,
                y: dragItem.current.offsetTop - e.clientY,
            };
            document.addEventListener('mousemove', handleDrag);
            document.addEventListener('mouseup', handleMouseUp);
        };

        const handleDrag = (e) => {
            e.preventDefault();
            dragItem.current.style.left = `${e.clientX + dragItemPosition.current.x}px`;
            dragItem.current.style.top = `${e.clientY + dragItemPosition.current.y}px`;
        };

        const handleMouseUp = () => {
            document.removeEventListener('mousemove', handleDrag);
            document.removeEventListener('mouseup', handleMouseUp);
        };

        if (dragItem.current) {
            dragItem.current.addEventListener('mousedown', handleDragStart);
        }

        return () => {
            if (dragItem.current) {
                dragItem.current.removeEventListener('mousedown', handleDragStart);
            }
            document.removeEventListener('mousemove', handleDrag);
            document.removeEventListener('mouseup', handleMouseUp);
        };
    }, []);

    const startBrailleTraining = () => {
        navigator.mediaDevices.getUserMedia({ video: true, audio: true })
            .then(stream => {
                videoRef.current.srcObject = stream;
                videoRef.current.muted = true;  // Mute the video element to prevent echo
                videoRef.current.play();
                setIsRecording(true);

                let options = { mimeType: 'video/webm' };
                if (!MediaRecorder.isTypeSupported(options.mimeType)) {
                    console.warn(`${options.mimeType} is not supported, using default MIME type.`);
                    delete options.mimeType;
                }

                const recorder = new MediaRecorder(stream, options);
                recorder.ondataavailable = event => {
                    if (event.data && event.data.size > 0) {
                        recordedChunks.current.push(event.data);
                    }
                };

                recorder.onstart = () => {
                    console.log("Recording started");
                };

                recorder.onerror = (event) => {
                    console.error("Recording error:", event.error);
                };

                recorder.start();
                setMediaRecorder(recorder);
                setShowTraining(true);
                dispatch(resetBrailleTraining());
                dispatch(updateBrailleTrainingPhase('letter')); // Start directly with letter training
            })
            .catch(err => {
                console.error("Error accessing media devices:", err);
            });
    };

    const startDemo = () => {
        navigator.mediaDevices.getUserMedia({ video: true, audio: true })
            .then(stream => {
                videoRef.current.srcObject = stream;
                videoRef.current.play();
                setIsRecording(true);
                dispatch(updateBrailleTrainingPhase('demo-lecture')); // Start with demo lecture

                let options = { mimeType: 'video/webm' };
                if (!MediaRecorder.isTypeSupported(options.mimeType)) {
                    console.warn(`${options.mimeType} is not supported, using default MIME type.`);
                    delete options.mimeType;
                }

                const recorder = new MediaRecorder(stream, options);
                recorder.ondataavailable = event => {
                    if (event.data && event.data.size > 0) {
                        recordedChunks.current.push(event.data);
                    }
                };

                recorder.start();
                setMediaRecorder(recorder);
                setShowTraining(true);
            })
            .catch(err => {
                console.error("Error accessing media devices:", err);
            });
    };

    const stopRecording = () => {
        if (mediaRecorder) {
            mediaRecorder.stop();
        }
        if (videoRef.current && videoRef.current.srcObject) {
            videoRef.current.srcObject.getTracks().forEach(track => track.stop());
            videoRef.current.srcObject = null;
        }

        if (currentPhase !== 'demo' && mediaRecorder) {
            mediaRecorder.onstop = () => {
                const blob = new Blob(recordedChunks.current, { type: "video/webm" });
                if (blob.size > 0) {
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = "braille-training-recording.webm";
                    document.body.appendChild(a);
                    a.click();
                    window.URL.revokeObjectURL(url);
                } else {
                    console.warn("No data was recorded.");
                }                setIsRecording(false);
                setMediaRecorder(null);
                recordedChunks.current = [];
                navigate('/results-braille');
            };
        }
        setIsRecording(false);
        setMediaRecorder(null);
    };

    const handleBraillePhaseCompletion = (phase, results = null) => {
        if (phase === 'demo-lecture') {
            dispatch(updateBrailleTrainingPhase('demo-test'));
            return;
        }

        if (phase === 'demo-test') {
            stopRecording();
            dispatch(updateBrailleTrainingPhase('complete')); // Or wherever you want to go after demo
            setShowTraining(false);
            return;
        }

        // if (phase === 'lecture') {
        //      dispatch(updateBrailleTrainingPhase('letter'));
        //      return;
        // }
        // Lecture phase removed from flow as per request to start directly with Letter Training

        if (phase === 'letter') {
            // Letter training completed, move to word training
            dispatch(updateBrailleTrainingPhase('word'));
        } else if (phase === 'word') {
            dispatch(updateBrailleTrainingPhase('test')); // Changed from 'complete' to 'test'
        } else if (phase === 'test') {
             dispatch(updateBrailleTrainingPhase('complete'));
             stopRecording();
        }
    };
    
    const openLink = () => {
        window.open('https://forms.gle/9mrnrRrHBxqs7tzL9', '_blank');
    };

    return (
        <div className="mx-auto min-h-screen">
            <Navbar/>
            <div ref={dragItem} className="absolute cursor-move" style={{ right: '1rem', bottom: '1rem' }}>
                <video 
                    ref={videoRef} 
                    className="w-48 h-36 bg-black border-2 border-gray-300 rounded" 
                    controls 
                    muted 
                />
            </div>

            {!showTraining && (
                <div className="flex flex-col py-10 px-5">
                    
                    {/* User Details Button - moved above the Braille Training Card Section */}
                    <div className='userButton mb-8'>
                        <button
                            onClick={openLink}
                            className="border-[1px] border-black mt-5 mx-5 px-4 py-2 bg-white text-black rounded hover:bg-gray-400 transition duration-300"
                        >
                            User Details
                        </button>
                    </div>

                    {/* Training Card Sections Side by Side */}
                    <div className="flex flex-col md:flex-row justify-center items-start gap-8 mb-8 w-full">
                        {/* Braille Training Card Section */}
                        <div className="bg-gradient-to-br from-green-50 to-emerald-100 rounded-xl p-8 border-2 border-green-200 w-full max-w-xl mx-auto flex-1">
                            <div className="text-center mb-6">
                                <div className="text-6xl mb-4">🤚</div>
                                <h2 className="text-3xl font-bold text-green-800 mb-4">Braille Keyboard Training</h2>
                                <p className="text-xl text-gray-700 mb-6">
                                    Learn to type using the 8-key Braille keyboard system<br />with interactive voice guidance.
                                </p>
                            </div>
                            <div className="space-y-2 text-lg text-gray-700 mb-8">
                                <p>✓ Interactive letter-by-letter training</p>
                                <p>✓ Voice instructions and feedback</p>
                                <p>✓ Word formation practice</p>
                                <p>✓ Performance analytics</p>
                                <p>✓ Progress tracking</p>
                            </div>
                            <button
                                onClick={isRecording ? stopRecording : startBrailleTraining}
                                className="w-full bg-green-600 hover:bg-green-700 text-white font-bold py-4 px-6 rounded-xl transition duration-300 transform hover:scale-105 text-lg"
                            >
                                {isRecording ? "End Training" : "Start Braille Training"}
                            </button>
                        </div>
                    </div>

                    {/* Instructions Section */}
                    <div className="bg-blue-100 border border-blue-300 rounded-xl p-8 mt-8 w-full ml-0" style={{ maxWidth: '100%' }}>
                        <h2 className="text-xl font-bold text-blue-700 mb-4">Instructions:</h2>
                        <ol className="list-decimal list-inside text-gray-800 text-base space-y-1">
                            <li>You need to give permission for the webcam and microphone for the training session to start.</li>
                            <li>This training has 2 main phases: Letter Training and Word Training.</li>
                            <li>In Letter Training, you'll learn to type individual Braille letters using the 8-key keyboard layout.</li>
                            <li>The Braille keyboard uses 8 keys: F, D, S, A (top row) and J, K, L, ; (bottom row).</li>
                            <li>Each letter has a unique pattern of keys that you need to press simultaneously.</li>
                            <li>In Word Training, you'll practice typing complete 3-letter words using the patterns you learned.</li>
                            <li>Voice instructions will guide you through each step of the training.</li>
                            <li>Visual feedback will show you which keys to press for each letter.</li>
                            <li>Your progress and performance will be tracked and analyzed.</li>
                            <li>Complete both training phases to finish the program.</li>
                            <li>You MUST complete both phases to store your training data.</li>
                        </ol>
                    </div>

                    <div className="flex gap-4 mt-4">
                        <button onClick={() => dispatch(updateBrailleTrainingPhase('letter'))} className="bg-gray-200 px-4 py-2 rounded">Letter Mode</button>
                        <button onClick={() => dispatch(updateBrailleTrainingPhase('word'))} className="bg-gray-200 px-4 py-2 rounded">Word Mode</button>
                        <button onClick={() => dispatch(updateBrailleTrainingPhase('test'))} className="bg-gray-200 px-4 py-2 rounded">Test Mode</button>
                    </div>
                </div>
            )}

            {showTraining && (
                <div>
                     {currentPhase === 'demo-lecture' && (
                        <DemoLecture onCompletion={() => handleBraillePhaseCompletion('demo-lecture')} />
                    )}
                    {currentPhase === 'demo-test' && (
                        <DemoTest onCompletion={(time, score) => handleBraillePhaseCompletion('demo-test', { time, score })} />
                    )}
                     {currentPhase === 'lecture' && (
                        <BrailleLecture 
                            onCompletion={() => handleBraillePhaseCompletion('lecture')} 
                            studentId={studentName}
                        />
                    )}
                    {currentPhase === 'letter' && (
                        <BrailleLetterTraining 
                            onComplete={(results) => handleBraillePhaseCompletion('letter', results)} 
                            studentId={studentName}
                            sessionNumber={location.state?.session || 1}
                        />
                    )}
                    {currentPhase === 'word' && (
                        <BrailleWordTraining 
                            onComplete={(results) => handleBraillePhaseCompletion('word', results)} 
                            studentId={studentName}
                            sessionNumber={location.state?.session || 1}
                        />
                    )}
                    {currentPhase === 'test' && (
                        <BrailleFinalTest 
                            onComplete={(results) => handleBraillePhaseCompletion('test', results)} 
                            studentId={studentName}
                            sessionNumber={location.state?.session || 1}
                        />
                    )}
                    {currentPhase === 'complete' && (
                        <div className="text-center p-8">
                            <h2 className="text-2xl font-bold text-green-600 mb-4">🎉 Training Complete!</h2>
                            <p className="text-lg mb-4">Congratulations! You have successfully completed the Braille keyboard training.</p>                            <button 
                                onClick={() => navigate('/results-braille')}
                                className="bg-green-500 text-white px-6 py-3 rounded-lg hover:bg-green-600 transition duration-300"
                            >
                                View Results
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
