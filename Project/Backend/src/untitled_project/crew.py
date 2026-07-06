import os


from crewai import LLM
from crewai import Agent, Crew, Process, Task
from crewai.project import CrewBase, agent, crew, task







@CrewBase
class UntitledProjectCrew:
    """UntitledProject crew"""

    
    @agent
    def attendance_session_manager(self) -> Agent:
        
        
        return Agent(
            config=self.agents_config["attendance_session_manager"],
            
            
            tools=[],
            
            reasoning=False,
            max_reasoning_attempts=None,
            inject_date=True,
            allow_delegation=False,
            max_iter=25,
            max_rpm=None,
            
            
            max_execution_time=None,
            llm=LLM(
                model="openai/gpt-4o-mini",
                
                
            ),
            
        )
        
    
    @agent
    def campus_access_validator(self) -> Agent:
        
        
        return Agent(
            config=self.agents_config["campus_access_validator"],
            
            
            tools=[],
            
            reasoning=False,
            max_reasoning_attempts=None,
            inject_date=True,
            allow_delegation=False,
            max_iter=25,
            max_rpm=None,
            
            
            max_execution_time=None,
            llm=LLM(
                model="openai/gpt-4o-mini",
                
                
            ),
            
        )
        
    
    @agent
    def identity_validation_specialist(self) -> Agent:
        
        
        return Agent(
            config=self.agents_config["identity_validation_specialist"],
            
            
            tools=[],
            
            reasoning=False,
            max_reasoning_attempts=None,
            inject_date=True,
            allow_delegation=False,
            max_iter=25,
            max_rpm=None,
            
            apps=[
                    "google_sheets/get_values",
                    ],
            
            
            max_execution_time=None,
            llm=LLM(
                model="openai/gpt-4o-mini",
                
                
            ),
            
        )
        
    
    @agent
    def attendance_recorder(self) -> Agent:
        
        
        return Agent(
            config=self.agents_config["attendance_recorder"],
            
            
            tools=[],
            
            reasoning=False,
            max_reasoning_attempts=None,
            inject_date=True,
            allow_delegation=False,
            max_iter=25,
            max_rpm=None,
            
            apps=[
                    "google_sheets/get_values",
                    
                    "google_sheets/append_values",
                    ],
            
            
            max_execution_time=None,
            llm=LLM(
                model="openai/gpt-4o-mini",
                
                
            ),
            
        )
        
    
    @agent
    def attendance_intelligence_analyst(self) -> Agent:
        
        
        return Agent(
            config=self.agents_config["attendance_intelligence_analyst"],
            
            
            tools=[],
            
            reasoning=False,
            max_reasoning_attempts=None,
            inject_date=True,
            allow_delegation=False,
            max_iter=25,
            max_rpm=None,
            
            apps=[
                    "google_sheets/get_values",
                    ],
            
            
            max_execution_time=None,
            llm=LLM(
                model="openai/gpt-4o-mini",
                
                
            ),
            
        )
        
    
    @agent
    def dashboard_data_coordinator(self) -> Agent:
        
        
        return Agent(
            config=self.agents_config["dashboard_data_coordinator"],
            
            
            tools=[],
            
            reasoning=False,
            max_reasoning_attempts=None,
            inject_date=True,
            allow_delegation=False,
            max_iter=25,
            max_rpm=None,
            
            apps=[
                    "google_sheets/update_values",
                    ],
            
            
            max_execution_time=None,
            llm=LLM(
                model="openai/gpt-4o-mini",
                
                
            ),
            
        )
        
    
    @agent
    def report_generation_specialist(self) -> Agent:
        
        
        return Agent(
            config=self.agents_config["report_generation_specialist"],
            
            
            tools=[],
            
            reasoning=False,
            max_reasoning_attempts=None,
            inject_date=True,
            allow_delegation=False,
            max_iter=25,
            max_rpm=None,
            
            apps=[
                    "google_sheets/create_spreadsheet",
                    
                    "google_docs/create_document_with_content",
                    ],
            
            
            max_execution_time=None,
            llm=LLM(
                model="openai/gpt-4o-mini",
                
                
            ),
            
        )
        
    
    @agent
    def communication_manager(self) -> Agent:
        
        
        return Agent(
            config=self.agents_config["communication_manager"],
            
            
            tools=[],
            
            reasoning=False,
            max_reasoning_attempts=None,
            inject_date=True,
            allow_delegation=False,
            max_iter=25,
            max_rpm=None,
            
            apps=[
                    "google_gmail/send_email",
                    
                    "slack/send_message",
                    ],
            
            
            max_execution_time=None,
            llm=LLM(
                model="openai/gpt-4o-mini",
                
                
            ),
            
        )
        
    

    
    @task
    def create_attendance_session(self) -> Task:
        return Task(
            config=self.tasks_config["create_attendance_session"],
            markdown=False,
            
            
        )
    
    @task
    def verify_network_access(self) -> Task:
        return Task(
            config=self.tasks_config["verify_network_access"],
            markdown=False,
            
            
        )
    
    @task
    def validate_student_identity(self) -> Task:
        return Task(
            config=self.tasks_config["validate_student_identity"],
            markdown=False,
            
            
        )
    
    @task
    def record_attendance(self) -> Task:
        return Task(
            config=self.tasks_config["record_attendance"],
            markdown=False,
            
            
        )
    
    @task
    def generate_attendance_analytics(self) -> Task:
        return Task(
            config=self.tasks_config["generate_attendance_analytics"],
            markdown=False,
            
            
        )
    
    @task
    def update_attendance_dashboard(self) -> Task:
        return Task(
            config=self.tasks_config["update_attendance_dashboard"],
            markdown=False,
            
            
        )
    
    @task
    def generate_attendance_reports(self) -> Task:
        return Task(
            config=self.tasks_config["generate_attendance_reports"],
            markdown=False,
            
            
        )
    
    @task
    def send_attendance_notifications(self) -> Task:
        return Task(
            config=self.tasks_config["send_attendance_notifications"],
            markdown=False,
            
            
        )
    

    @crew
    def crew(self) -> Crew:
        """Creates the UntitledProject crew"""

        return Crew(
            agents=self.agents,  # Automatically created by the @agent decorator
            tasks=self.tasks,  # Automatically created by the @task decorator
            process=Process.sequential,
            verbose=True,

            chat_llm=LLM(model="openai/gpt-4o-mini"),
        )


