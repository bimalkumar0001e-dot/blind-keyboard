import { 
    STORE_BRAILLE_LETTER_RESULTS, 
    STORE_BRAILLE_WORD_RESULTS, 
    UPDATE_BRAILLE_TRAINING_PHASE, 
    RESET_BRAILLE_TRAINING 
} from '../actions/actionTypes';

const initialState = {
    currentPhase: 'letter', // 'letter', 'word', 'test', 'complete'
    letterTraining: {
        completed: false,
        letterStats: {},
        overallStats: null,
        completedAt: null
    },
    wordTraining: {
        completed: false,
        wordStats: {},
        overallStats: null,
        completedAt: null
    },
    finalTest: {
        completed: false,
        accuracy: null,
        totalTime: null,
        results: [],
        timestamp: null
    },
    sessionData: {
        startTime: null,
        totalTime: null,
        phasesCompleted: [],
        overallAccuracy: null,
        totalErrors: 0
    }
};

const brailleTrainingReducer = (state = initialState, action) => {
    switch (action.type) {
        case 'UPDATE_BRAILLE_TRAINING':
            let newState = { ...state };
            
            // Handle both letter and word training updates
            if (action.payload.letterTraining) {
                const letterStats = action.payload.letterTraining;
                newState = {
                    ...newState,
                    letterTraining: {
                        completed: true,
                        letterStats: letterStats.letterStats || {},
                        overallStats: letterStats,
                        completedAt: letterStats.timestamp
                    },
                    sessionData: {
                        ...newState.sessionData,
                        startTime: newState.sessionData.startTime || new Date().toISOString(),
                        phasesCompleted: [...newState.sessionData.phasesCompleted, 'letter'],
                        totalErrors: newState.sessionData.totalErrors + (letterStats.totalErrors || 0)
                    },
                    currentPhase: action.payload.currentPhase || 'word'
                };
            }
            
            if (action.payload.wordTraining) {
                const wordStats = action.payload.wordTraining;
                newState = {
                    ...newState,
                    wordTraining: {
                        completed: true,
                        wordStats: wordStats.wordStats || {},
                        overallStats: wordStats,
                        completedAt: wordStats.timestamp
                    },
                    sessionData: {
                        ...newState.sessionData,
                        phasesCompleted: [...newState.sessionData.phasesCompleted, 'word'],
                        totalErrors: newState.sessionData.totalErrors + (wordStats.totalErrors || 0)
                    },
                    currentPhase: action.payload.currentPhase || 'test' // Move to test after word
                };
            }

            if (action.payload.finalTest) {
                const testStats = action.payload.finalTest;
                newState = {
                    ...newState,
                    finalTest: {
                        completed: true,
                        accuracy: testStats.accuracy,
                        totalTime: testStats.totalTime,
                        results: testStats.results,
                        timestamp: testStats.timestamp,
                        rawResults: testStats.rawResults || testStats.results // <-- ensure rawResults is stored
                    },
                    sessionData: {
                        ...newState.sessionData,
                        phasesCompleted: [...newState.sessionData.phasesCompleted, 'test'],
                    },
                    currentPhase: action.payload.currentPhase || 'complete'
                };
            }

            // Also check for direct phase update in payload if needed
            if (action.payload.currentPhase) {
                newState.currentPhase = action.payload.currentPhase;
            }

            return newState;

        case UPDATE_BRAILLE_TRAINING_PHASE:
            return {
                ...state,
                currentPhase: action.payload
            };

        case RESET_BRAILLE_TRAINING:
            return initialState;

        default:
            return state;
    }
};

export default brailleTrainingReducer;
