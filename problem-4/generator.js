const LogGenerator = (() => {
    const messages = {
        INFO:[
            ["auth-service","User login successful"],
            ["api-gateway","GET /api/v1/projects returned 200"],
            ["cache-service","Cache hit for project data"],
            ["database","Database connection established"],
            ["notification","Email notification delivered"],
            ["payment-service","Payment processed successfully"],
            ["scheduler","Scheduled backup completed"],
            ["worker","Background job completed"],
            ["storage","File uploaded successfully"],
            ["health","Liveness probe successful"],
            ["auth-service","Access token refreshed"],
            ["api-gateway","Request completed successfully"]
        ],

        WARN:[
            ["rate-limiter","High request rate detected"],
            ["database","Slow query detected"],
            ["cache-service","Cache memory usage above 80%"],
            ["storage","Available disk space is low"],
            ["api-gateway","Request taking longer than expected"],
            ["worker","Job delayed, retry scheduled"],
            ["auth-service","Multiple failed login attempts"],
            ["payment-service","Payment retry scheduled"]
        ],

        ERROR:[
            ["auth-service","Login failed due to invalid credentials"],
            ["database","Database connection timeout"],
            ["api-gateway","GET /api/orders returned 500"],
            ["payment-service","Payment failed, card declined"],
            ["cache-service","Cache connection failed"],
            ["worker","Background job failed"],
            ["storage","File upload failed"],
            ["notification","Email delivery timeout"],
            ["api-gateway","Request failed with status 503"],
            ["database","Transaction rollback failed"]
        ],

        DEBUG:[
            ["database","Query executed for user records"],
            ["cache-service","Checking cache for session data"],
            ["worker","Starting background job"],
            ["auth-service","Validating user session"],
            ["api-gateway","Parsing request headers"],
            ["scheduler","Checking pending tasks"],
            ["metrics","Collected application performance data"],
            ["cache-service","Cache entry removed"],
            ["database","Preparing SQL statement"]
        ]
    };

    let id = 0;
    let timer = null;

    function randomItem(items){
        return items[Math.floor(Math.random() * items.length)];
    }

    function getLevel(){
        const value = Math.random();

        if(value < 0.50) return "INFO";
        if(value < 0.70) return "DEBUG";
        if(value < 0.88) return "WARN";

        return "ERROR";
    }

    function createLog(timestamp){
        const level = getLevel();
        const [service,text] = randomItem(messages[level]);

        const requestId = Math.floor(
            Math.random() * 16777216
        ).toString(16).padStart(6,"0");

        const duration = Math.floor(Math.random() * 950) + 1;

        return {
            id:++id,
            timestamp,
            level,
            service,
            message:`${text} | req=${requestId} | ${duration}ms`
        };
    }

    function initialLogs(count = 50000){
        const logs = [];
        const start = Date.now() - count * 40;

        for(let i = 0; i < count; i++){
            logs.push(createLog(start + i * 40));
        }

        return logs;
    }

    function start(onLog){
        if(timer !== null) return;

        timer = setInterval(() => {
            onLog(createLog(Date.now()));
        },40);
    }

    function stop(){
        clearInterval(timer);
        timer = null;
    }

    return {
        initialLogs,
        start,
        stop
    };
})();