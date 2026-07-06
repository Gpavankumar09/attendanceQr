#!/usr/bin/env python
import sys
from untitled_project.crew import UntitledProjectCrew

# This main file is intended to be a way for your to run your
# crew locally, so refrain from adding unnecessary logic into this file.
# Replace with inputs you want to test with, it will automatically
# interpolate any tasks and agents information

def run():
    """
    Run the crew.
    """
    inputs = {
        'faculty_id': 'sample_value',
        'subject_id': 'sample_value',
        'class_id': 'sample_value',
        'student_ip': 'sample_value',
        'wifi_ssid': 'sample_value',
        'latitude': 'sample_value',
        'longitude': 'sample_value',
        'student_id': 'sample_value',
        'spreadsheet_id': 'sample_value',
        'report_type': 'sample_value',
        'qr_token': 'sample_value',
        'student_email': 'sample_value',
        'faculty_email': 'sample_value',
        'admin_email': 'sample_value',
        'slack_channel': 'sample_value'
    }
    UntitledProjectCrew().crew().kickoff(inputs=inputs)


def train():
    """
    Train the crew for a given number of iterations.
    """
    inputs = {
        'faculty_id': 'sample_value',
        'subject_id': 'sample_value',
        'class_id': 'sample_value',
        'student_ip': 'sample_value',
        'wifi_ssid': 'sample_value',
        'latitude': 'sample_value',
        'longitude': 'sample_value',
        'student_id': 'sample_value',
        'spreadsheet_id': 'sample_value',
        'report_type': 'sample_value',
        'qr_token': 'sample_value',
        'student_email': 'sample_value',
        'faculty_email': 'sample_value',
        'admin_email': 'sample_value',
        'slack_channel': 'sample_value'
    }
    try:
        UntitledProjectCrew().crew().train(n_iterations=int(sys.argv[1]), filename=sys.argv[2], inputs=inputs)

    except Exception as e:
        raise Exception(f"An error occurred while training the crew: {e}")

def replay():
    """
    Replay the crew execution from a specific task.
    """
    try:
        UntitledProjectCrew().crew().replay(task_id=sys.argv[1])

    except Exception as e:
        raise Exception(f"An error occurred while replaying the crew: {e}")

def test():
    """
    Test the crew execution and returns the results.
    """
    inputs = {
        'faculty_id': 'sample_value',
        'subject_id': 'sample_value',
        'class_id': 'sample_value',
        'student_ip': 'sample_value',
        'wifi_ssid': 'sample_value',
        'latitude': 'sample_value',
        'longitude': 'sample_value',
        'student_id': 'sample_value',
        'spreadsheet_id': 'sample_value',
        'report_type': 'sample_value',
        'qr_token': 'sample_value',
        'student_email': 'sample_value',
        'faculty_email': 'sample_value',
        'admin_email': 'sample_value',
        'slack_channel': 'sample_value'
    }
    try:
        UntitledProjectCrew().crew().test(n_iterations=int(sys.argv[1]), openai_model_name=sys.argv[2], inputs=inputs)

    except Exception as e:
        raise Exception(f"An error occurred while testing the crew: {e}")

if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("Usage: main.py <command> [<args>]")
        sys.exit(1)

    command = sys.argv[1]
    if command == "run":
        run()
    elif command == "train":
        train()
    elif command == "replay":
        replay()
    elif command == "test":
        test()
    else:
        print(f"Unknown command: {command}")
        sys.exit(1)
